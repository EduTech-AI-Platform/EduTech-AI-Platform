package fa.training.courseservice.course_manager.services.dashboard;

import fa.training.courseservice.course_manager.dtos.responses.dashboard.*;
import fa.training.courseservice.course_manager.entites.*;
import fa.training.courseservice.course_manager.enums.AttendanceStatus;
import fa.training.courseservice.course_manager.enums.ClassStatus;
import fa.training.courseservice.course_manager.enums.EnrollmentStatus;
import fa.training.courseservice.course_manager.enums.TopicStatus;
import fa.training.courseservice.course_manager.repositories.*;
import jakarta.persistence.criteria.Predicate;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Transactional(readOnly = true)
public class CourseDashboardServiceImpl implements CourseDashboardService {

    TrainingClassRepository trainingClassRepository;
    TopicRepository topicRepository;
    TopicChapterRepository topicChapterRepository;
    TopicSessionRepository topicSessionRepository;
    TopicActivityRepository topicActivityRepository;
    TopicAssessmentRepository topicAssessmentRepository;
    EnrollmentRepository enrollmentRepository;
    AttendanceRepository attendanceRepository;
    TechnicalGroupRepository technicalGroupRepository;
    AcademyBrandRepository academyBrandRepository;

    private static final String[] MONTH_NAMES = {
            "Tháng 1", "Tháng 2", "Tháng 3", "Tháng 4", "Tháng 5", "Tháng 6",
            "Tháng 7", "Tháng 8", "Tháng 9", "Tháng 10", "Tháng 11", "Tháng 12"
    };

    // =========================================================================
    // 1. SUMMARY KPI CARDS
    // =========================================================================
    @Override
    public CourseDashboardSummaryResponse getSummary(Long brandId, Long technicalGroupId, Integer year) {
        Specification<TrainingClass> classSpec = buildClassSpecification(brandId, technicalGroupId, year);
        List<TrainingClass> classes = trainingClassRepository.findAll(classSpec);

        long totalClasses = classes.size();
        long ongoingClasses = classes.stream().filter(c -> c.getStatus() == ClassStatus.ONGOING).count();
        long draftClasses = classes.stream().filter(c -> c.getStatus() == ClassStatus.DRAFT).count();
        long completedClasses = classes.stream().filter(c -> c.getStatus() == ClassStatus.COMPLETED).count();

        // Enrollments
        Specification<Enrollment> enrollSpec = buildEnrollmentSpecification(brandId, technicalGroupId, null, year);
        List<Enrollment> enrollments = enrollmentRepository.findAll(enrollSpec);
        long totalTrainees = enrollments.size();
        long activeTrainees = enrollments.stream()
                .filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE || e.getStatus() == EnrollmentStatus.ENROLLED)
                .count();

        long passedCount = enrollments.stream().filter(e -> e.getStatus() == EnrollmentStatus.PASSED).count();
        long failedCount = enrollments.stream().filter(e -> e.getStatus() == EnrollmentStatus.FAILED).count();
        long droppedCount = enrollments.stream().filter(e -> e.getStatus() == EnrollmentStatus.DROPPED_OUT).count();
        long finishedOutcomeTotal = passedCount + failedCount + droppedCount;
        double graduationRate = finishedOutcomeTotal > 0
                ? roundOneDecimal((double) passedCount * 100.0 / finishedOutcomeTotal)
                : 0.0;

        // Topics
        Specification<Topic> topicSpec = buildTopicSpecification(technicalGroupId);
        List<Topic> topics = topicRepository.findAll(topicSpec);
        long activeTopics = topics.stream().filter(t -> t.getStatus() == TopicStatus.ACTIVE).count();
        long draftTopics = topics.stream().filter(t -> t.getStatus() == TopicStatus.DRAFT).count();

        // Attendance Rate
        List<Attendance> attendances = attendanceRepository.findAll();
        long totalAttendanceRecords = attendances.size();
        long presentAttendanceCount = attendances.stream()
                .filter(a -> a.getStatus() == AttendanceStatus.PRESENT)
                .count();
        double attendanceRate = totalAttendanceRecords > 0
                ? roundOneDecimal((double) presentAttendanceCount * 100.0 / totalAttendanceRecords)
                : 0.0;

        // Enrollment Capacity Rate
        long totalPlannedTrainees = classes.stream()
                .mapToLong(c -> c.getPlannedTraineeCount() != null ? c.getPlannedTraineeCount() : 0)
                .sum();
        double enrollmentCapacityRate = totalPlannedTrainees > 0
                ? roundOneDecimal((double) totalTrainees * 100.0 / totalPlannedTrainees)
                : 0.0;

        return CourseDashboardSummaryResponse.builder()
                .totalClasses(totalClasses)
                .ongoingClasses(ongoingClasses)
                .draftClasses(draftClasses)
                .completedClasses(completedClasses)
                .totalTrainees(totalTrainees)
                .activeTrainees(activeTrainees)
                .graduationRate(graduationRate)
                .activeTopics(activeTopics)
                .draftTopics(draftTopics)
                .attendanceRate(attendanceRate)
                .enrollmentCapacityRate(enrollmentCapacityRate)
                .build();
    }

    // =========================================================================
    // 2. CLASS & OPERATIONS ANALYTICS
    // =========================================================================
    @Override
    public ClassAnalyticsResponse getClassAnalytics(Long brandId, Long technicalGroupId, Integer year) {
        Specification<TrainingClass> classSpec = buildClassSpecification(brandId, technicalGroupId, year);
        List<TrainingClass> classes = trainingClassRepository.findAll(classSpec);
        long totalClasses = classes.size();

        // 1. Classes By Status
        Map<ClassStatus, Long> countByStatus = classes.stream()
                .collect(Collectors.groupingBy(
                        c -> c.getStatus() != null ? c.getStatus() : ClassStatus.DRAFT,
                        Collectors.counting()
                ));
        List<NameCountResponse> classesByStatus = Arrays.stream(ClassStatus.values())
                .map(st -> {
                    long cnt = countByStatus.getOrDefault(st, 0L);
                    double pct = totalClasses > 0 ? roundOneDecimal((double) cnt * 100.0 / totalClasses) : 0.0;
                    return NameCountResponse.builder()
                            .name(st.name())
                            .count(cnt)
                            .percentage(pct)
                            .build();
                })
                .collect(Collectors.toList());

        // 2. Classes By Technical Group
        Map<String, Long> countByTechGroup = classes.stream()
                .collect(Collectors.groupingBy(
                        c -> c.getSkill() != null && c.getSkill().getName() != null ? c.getSkill().getName() : "Khác",
                        Collectors.counting()
                ));
        List<NameCountResponse> classesByTechGroup = countByTechGroup.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .map(e -> NameCountResponse.builder()
                        .name(e.getKey())
                        .count(e.getValue())
                        .percentage(totalClasses > 0 ? roundOneDecimal((double) e.getValue() * 100.0 / totalClasses) : 0.0)
                        .build())
                .collect(Collectors.toList());

        // 3. Classes By Academy Brand
        Map<String, Long> countByBrand = classes.stream()
                .collect(Collectors.groupingBy(
                        c -> c.getAcademyBrand() != null && c.getAcademyBrand().getName() != null
                                ? c.getAcademyBrand().getName()
                                : "Chưa xác định",
                        Collectors.counting()
                ));
        List<NameCountResponse> classesByBrand = countByBrand.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .map(e -> NameCountResponse.builder()
                        .name(e.getKey())
                        .count(e.getValue())
                        .percentage(totalClasses > 0 ? roundOneDecimal((double) e.getValue() * 100.0 / totalClasses) : 0.0)
                        .build())
                .collect(Collectors.toList());

        // 4. Classes By Format
        Map<String, Long> countByFormat = classes.stream()
                .collect(Collectors.groupingBy(
                        c -> c.getTrainingFormat() != null && c.getTrainingFormat().getName() != null
                                ? c.getTrainingFormat().getName()
                                : "Offline",
                        Collectors.counting()
                ));
        List<NameCountResponse> classesByFormat = countByFormat.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .map(e -> NameCountResponse.builder()
                        .name(e.getKey())
                        .count(e.getValue())
                        .percentage(totalClasses > 0 ? roundOneDecimal((double) e.getValue() * 100.0 / totalClasses) : 0.0)
                        .build())
                .collect(Collectors.toList());

        // 5. Monthly Trend (12 Months of selected year or current year)
        int targetYear = year != null ? year : LocalDate.now().getYear();
        List<MonthlyClassTrendResponse> monthlyTrends = new ArrayList<>(12);
        for (int m = 1; m <= 12; m++) {
            final int monthIndex = m;
            long expected = classes.stream()
                    .filter(c -> c.getExpectedStartDate() != null
                            && c.getExpectedStartDate().getYear() == targetYear
                            && c.getExpectedStartDate().getMonthValue() == monthIndex)
                    .count();
            long actual = classes.stream()
                    .filter(c -> c.getActualStartDate() != null
                            && c.getActualStartDate().getYear() == targetYear
                            && c.getActualStartDate().getMonthValue() == monthIndex)
                    .count();

            monthlyTrends.add(MonthlyClassTrendResponse.builder()
                    .month(monthIndex)
                    .monthName(MONTH_NAMES[monthIndex - 1])
                    .expectedCount(expected)
                    .actualCount(actual)
                    .build());
        }

        return ClassAnalyticsResponse.builder()
                .classesByStatus(classesByStatus)
                .classesByTechGroup(classesByTechGroup)
                .classesByBrand(classesByBrand)
                .classesByFormat(classesByFormat)
                .monthlyTrends(monthlyTrends)
                .build();
    }

    // =========================================================================
    // 3. CURRICULUM & SYLLABUS ANALYTICS
    // =========================================================================
    @Override
    public CurriculumAnalyticsResponse getCurriculumAnalytics(Long technicalGroupId) {
        // 1. Time Allocation across all Topic Activities
        List<TopicActivity> activities = topicActivityRepository.findAll();
        Map<String, Integer> minutesByDeliveryType = new LinkedHashMap<>();
        int totalMinutes = 0;

        for (TopicActivity a : activities) {
            String dt = a.getDeliveryType() != null && a.getDeliveryType().getName() != null
                    ? a.getDeliveryType().getName()
                    : "Khác";
            int dur = a.getDurationMinutes() != null ? a.getDurationMinutes() : 0;
            minutesByDeliveryType.put(dt, minutesByDeliveryType.getOrDefault(dt, 0) + dur);
            totalMinutes += dur;
        }

        final int finalTotalMinutes = totalMinutes;
        List<TimeAllocationShareResponse> timeAllocations = minutesByDeliveryType.entrySet().stream()
                .map(e -> {
                    double pct = finalTotalMinutes > 0
                            ? roundOneDecimal((double) e.getValue() * 100.0 / finalTotalMinutes)
                            : 0.0;
                    return TimeAllocationShareResponse.builder()
                            .deliveryTypeName(e.getKey())
                            .totalMinutes(e.getValue())
                            .percentage(pct)
                            .build();
                })
                .sorted(Comparator.comparing(TimeAllocationShareResponse::getTotalMinutes).reversed())
                .collect(Collectors.toList());

        // 2. Topic Status By Technical Group
        Specification<Topic> topicSpec = buildTopicSpecification(technicalGroupId);
        List<Topic> topics = topicRepository.findAll(topicSpec);

        Map<String, List<Topic>> topicsByTg = topics.stream()
                .collect(Collectors.groupingBy(
                        t -> t.getTechnicalGroup() != null && t.getTechnicalGroup().getName() != null
                                ? t.getTechnicalGroup().getName()
                                : "Chưa phân nhóm"
                ));

        List<TechGroupTopicStatusResponse> topicStatusByTechGroup = topicsByTg.entrySet().stream()
                .map(e -> {
                    long active = e.getValue().stream().filter(t -> t.getStatus() == TopicStatus.ACTIVE).count();
                    long draft = e.getValue().stream().filter(t -> t.getStatus() == TopicStatus.DRAFT).count();
                    long total = e.getValue().size();
                    return TechGroupTopicStatusResponse.builder()
                            .techGroupName(e.getKey())
                            .activeCount(active)
                            .draftCount(draft)
                            .totalCount(total)
                            .build();
                })
                .sorted(Comparator.comparing(TechGroupTopicStatusResponse::getTotalCount).reversed())
                .collect(Collectors.toList());

        // 3. Assessment Averages
        List<TopicAssessment> assessments = topicAssessmentRepository.findAll();
        Map<String, List<TopicAssessment>> assessmentsByType = assessments.stream()
                .collect(Collectors.groupingBy(
                        a -> a.getAssessmentType() != null && a.getAssessmentType().getName() != null
                                ? a.getAssessmentType().getName()
                                : "Khác"
                ));

        List<AssessmentWeightStatResponse> assessmentAverages = assessmentsByType.entrySet().stream()
                .map(e -> {
                    double avgQty = e.getValue().stream()
                            .mapToInt(a -> a.getQuantity() != null ? a.getQuantity() : 1)
                            .average()
                            .orElse(1.0);
                    double avgWeight = e.getValue().stream()
                            .mapToDouble(a -> a.getWeightPercent() != null ? a.getWeightPercent().doubleValue() : 0.0)
                            .average()
                            .orElse(0.0);
                    return AssessmentWeightStatResponse.builder()
                            .assessmentTypeName(e.getKey())
                            .avgQuantity(roundOneDecimal(avgQty))
                            .avgWeightPercent(roundOneDecimal(avgWeight))
                            .count((long) e.getValue().size())
                            .build();
                })
                .sorted(Comparator.comparing(AssessmentWeightStatResponse::getAvgWeightPercent).reversed())
                .collect(Collectors.toList());

        // 4. Averages per Topic
        long totalTopicCount = topics.size();
        long totalChapters = topicChapterRepository.count();
        long totalSessions = topicSessionRepository.count();

        double avgChapters = totalTopicCount > 0 ? roundOneDecimal((double) totalChapters / totalTopicCount) : 0.0;
        double avgSessions = totalTopicCount > 0 ? roundOneDecimal((double) totalSessions / totalTopicCount) : 0.0;

        return CurriculumAnalyticsResponse.builder()
                .timeAllocations(timeAllocations)
                .topicStatusByTechGroup(topicStatusByTechGroup)
                .assessmentAverages(assessmentAverages)
                .averageChaptersPerTopic(avgChapters)
                .averageSessionsPerTopic(avgSessions)
                .build();
    }

    // =========================================================================
    // 4. TRAINEE & QUALITY ANALYTICS
    // =========================================================================
    @Override
    public TraineeAnalyticsResponse getTraineeAnalytics(Long brandId, Long technicalGroupId, Long classId, Integer year) {
        Specification<Enrollment> enrollSpec = buildEnrollmentSpecification(brandId, technicalGroupId, classId, year);
        List<Enrollment> enrollments = enrollmentRepository.findAll(enrollSpec);
        long totalEnrollments = enrollments.size();

        // 1. Outcome Breakdown (PASSED, FAILED, DROPPED_OUT, ACTIVE, ENROLLED, ...)
        Map<EnrollmentStatus, Long> countByStatus = enrollments.stream()
                .collect(Collectors.groupingBy(
                        e -> e.getStatus() != null ? e.getStatus() : EnrollmentStatus.ACTIVE,
                        Collectors.counting()
                ));

        List<NameCountResponse> outcomeBreakdown = countByStatus.entrySet().stream()
                .sorted(Map.Entry.<EnrollmentStatus, Long>comparingByValue().reversed())
                .map(e -> NameCountResponse.builder()
                        .name(e.getKey().name())
                        .count(e.getValue())
                        .percentage(totalEnrollments > 0 ? roundOneDecimal((double) e.getValue() * 100.0 / totalEnrollments) : 0.0)
                        .build())
                .collect(Collectors.toList());

        // 2. Attendance Breakdown
        List<Attendance> attendances;
        if (classId != null) {
            attendances = attendanceRepository.findAllByClassId(classId);
        } else {
            attendances = attendanceRepository.findAll();
        }
        long totalAttendances = attendances.size();

        Map<AttendanceStatus, Long> countByAttStatus = attendances.stream()
                .collect(Collectors.groupingBy(
                        a -> a.getStatus() != null ? a.getStatus() : AttendanceStatus.PRESENT,
                        Collectors.counting()
                ));

        List<NameCountResponse> attendanceBreakdown = Arrays.stream(AttendanceStatus.values())
                .map(st -> {
                    long cnt = countByAttStatus.getOrDefault(st, 0L);
                    double pct = totalAttendances > 0 ? roundOneDecimal((double) cnt * 100.0 / totalAttendances) : 0.0;
                    return NameCountResponse.builder()
                            .name(st.name())
                            .count(cnt)
                            .percentage(pct)
                            .build();
                })
                .collect(Collectors.toList());

        // 3. Class Capacity Comparisons (Recent or Ongoing classes)
        Specification<TrainingClass> classSpec = buildClassSpecification(brandId, technicalGroupId, year);
        List<TrainingClass> classes = trainingClassRepository.findAll(classSpec);

        Map<Long, Long> enrollCountByClassId = enrollments.stream()
                .filter(e -> e.getTrainingClass() != null && e.getTrainingClass().getId() != null)
                .collect(Collectors.groupingBy(e -> e.getTrainingClass().getId(), Collectors.counting()));

        List<ClassCapacityCompareResponse> capacityComparisons = classes.stream()
                .limit(8)
                .map(c -> {
                    int planned = c.getPlannedTraineeCount() != null ? c.getPlannedTraineeCount() : 0;
                    long actual = enrollCountByClassId.getOrDefault(c.getId(), 0L);
                    double fillRate = planned > 0 ? roundOneDecimal((double) actual * 100.0 / planned) : 0.0;
                    return ClassCapacityCompareResponse.builder()
                            .classId(c.getId())
                            .classCode(c.getCode())
                            .className(c.getName())
                            .plannedCount(planned)
                            .actualCount(actual)
                            .fillRate(fillRate)
                            .build();
                })
                .sorted(Comparator.comparing(ClassCapacityCompareResponse::getPlannedCount).reversed())
                .collect(Collectors.toList());

        return TraineeAnalyticsResponse.builder()
                .outcomeBreakdown(outcomeBreakdown)
                .attendanceBreakdown(attendanceBreakdown)
                .capacityComparisons(capacityComparisons)
                .build();
    }

    // =========================================================================
    // 5. ALERTS & UPCOMING ACTIVITIES
    // =========================================================================
    @Override
    public AlertsAndUpcomingResponse getAlertsAndUpcoming(Long brandId, Integer limit) {
        int maxItems = (limit != null && limit > 0) ? limit : 5;

        // 1. Upcoming Classes: expectedStartDate >= Today or in DRAFT
        LocalDate today = LocalDate.now();
        List<TrainingClass> allUpcoming = trainingClassRepository.findAll((root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (brandId != null) {
                predicates.add(cb.equal(root.get("academyBrand").get("id"), brandId));
            }
            predicates.add(cb.or(
                    cb.equal(root.get("status"), ClassStatus.DRAFT),
                    cb.greaterThanOrEqualTo(root.get("expectedStartDate"), today)
            ));
            query.orderBy(cb.asc(root.get("expectedStartDate")));
            return cb.and(predicates.toArray(new Predicate[0]));
        });

        // Compute enrolled trainees
        Map<Long, Long> enrolledCounts = enrollmentRepository.findAll().stream()
                .filter(e -> e.getTrainingClass() != null)
                .collect(Collectors.groupingBy(e -> e.getTrainingClass().getId(), Collectors.counting()));

        List<UpcomingClassResponse> upcomingClasses = allUpcoming.stream()
                .limit(maxItems)
                .map(c -> UpcomingClassResponse.builder()
                        .id(c.getId())
                        .code(c.getCode())
                        .name(c.getName())
                        .status(c.getStatus())
                        .expectedStartDate(c.getExpectedStartDate())
                        .brandName(c.getAcademyBrand() != null ? c.getAcademyBrand().getName() : "")
                        .technicalGroupName(c.getSkill() != null ? c.getSkill().getName() : "")
                        .plannedTraineeCount(c.getPlannedTraineeCount() != null ? c.getPlannedTraineeCount() : 0)
                        .enrolledCount(enrolledCounts.getOrDefault(c.getId(), 0L))
                        .build())
                .collect(Collectors.toList());

        // 2. At-Risk Classes (Ongoing classes with low attendance or high dropout)
        List<TrainingClass> ongoingClasses = trainingClassRepository.findAll((root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (brandId != null) {
                predicates.add(cb.equal(root.get("academyBrand").get("id"), brandId));
            }
            predicates.add(cb.equal(root.get("status"), ClassStatus.ONGOING));
            return cb.and(predicates.toArray(new Predicate[0]));
        });

        List<AtRiskClassResponse> atRiskClasses = new ArrayList<>();
        for (TrainingClass c : ongoingClasses) {
            List<Enrollment> classEnrollments = enrollmentRepository.findByTrainingClassId(c.getId());
            long totalEnrolled = classEnrollments.size();
            long dropouts = classEnrollments.stream()
                    .filter(e -> e.getStatus() == EnrollmentStatus.DROPPED_OUT)
                    .count();
            double dropoutRate = totalEnrolled > 0
                    ? roundOneDecimal((double) dropouts * 100.0 / totalEnrolled)
                    : 0.0;

            List<Attendance> classAttendances = attendanceRepository.findAllByClassId(c.getId());
            long totalAtt = classAttendances.size();
            long presentAtt = classAttendances.stream()
                    .filter(a -> a.getStatus() == AttendanceStatus.PRESENT)
                    .count();
            double attRate = totalAtt > 0
                    ? roundOneDecimal((double) presentAtt * 100.0 / totalAtt)
                    : 100.0;

            if (dropoutRate >= 10.0) {
                atRiskClasses.add(AtRiskClassResponse.builder()
                        .id(c.getId())
                        .code(c.getCode())
                        .name(c.getName())
                        .riskType("HIGH_DROPOUT")
                        .riskReason("Tỷ lệ bỏ học cao (" + dropoutRate + "%)")
                        .attendanceRate(attRate)
                        .dropoutRate(dropoutRate)
                        .build());
            } else if (attRate < 80.0 && totalAtt >= 5) {
                atRiskClasses.add(AtRiskClassResponse.builder()
                        .id(c.getId())
                        .code(c.getCode())
                        .name(c.getName())
                        .riskType("LOW_ATTENDANCE")
                        .riskReason("Tỷ lệ chuyên cần thấp (" + attRate + "%)")
                        .attendanceRate(attRate)
                        .dropoutRate(dropoutRate)
                        .build());
            }

            if (atRiskClasses.size() >= maxItems) break;
        }

        // 3. Pending Topics in DRAFT
        List<Topic> draftTopics = topicRepository.findAll((root, query, cb) -> {
            query.orderBy(cb.asc(root.get("createdAt")));
            return cb.equal(root.get("status"), TopicStatus.DRAFT);
        });

        LocalDateTime now = LocalDateTime.now();
        List<PendingTopicResponse> pendingTopics = draftTopics.stream()
                .limit(maxItems)
                .map(t -> {
                    long days = t.getCreatedAt() != null ? ChronoUnit.DAYS.between(t.getCreatedAt(), now) : 0;
                    return PendingTopicResponse.builder()
                            .id(t.getId())
                            .code(t.getCode())
                            .version(t.getVersion())
                            .name(t.getName())
                            .technicalGroupName(t.getTechnicalGroup() != null ? t.getTechnicalGroup().getName() : "")
                            .createdAt(t.getCreatedAt())
                            .daysInDraft(days)
                            .build();
                })
                .collect(Collectors.toList());

        return AlertsAndUpcomingResponse.builder()
                .upcomingClasses(upcomingClasses)
                .atRiskClasses(atRiskClasses)
                .pendingTopics(pendingTopics)
                .build();
    }

    // =========================================================================
    // HELPER SPECIFICATIONS
    // =========================================================================
    private Specification<TrainingClass> buildClassSpecification(Long brandId, Long technicalGroupId, Integer year) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (brandId != null) {
                predicates.add(cb.equal(root.get("academyBrand").get("id"), brandId));
            }
            if (technicalGroupId != null) {
                predicates.add(cb.equal(root.get("skill").get("id"), technicalGroupId));
            }
            if (year != null) {
                LocalDate startOfYear = LocalDate.of(year, 1, 1);
                LocalDate endOfYear = LocalDate.of(year, 12, 31);
                predicates.add(cb.between(root.get("expectedStartDate"), startOfYear, endOfYear));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    private Specification<Enrollment> buildEnrollmentSpecification(Long brandId, Long technicalGroupId, Long classId, Integer year) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (classId != null) {
                predicates.add(cb.equal(root.get("trainingClass").get("id"), classId));
            }
            if (brandId != null) {
                predicates.add(cb.equal(root.get("trainingClass").get("academyBrand").get("id"), brandId));
            }
            if (technicalGroupId != null) {
                predicates.add(cb.equal(root.get("trainingClass").get("skill").get("id"), technicalGroupId));
            }
            if (year != null) {
                LocalDate startOfYear = LocalDate.of(year, 1, 1);
                LocalDate endOfYear = LocalDate.of(year, 12, 31);
                predicates.add(cb.between(root.get("enrolledDate"), startOfYear, endOfYear));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    private Specification<Topic> buildTopicSpecification(Long technicalGroupId) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (technicalGroupId != null) {
                predicates.add(cb.equal(root.get("technicalGroup").get("id"), technicalGroupId));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    private double roundOneDecimal(double value) {
        if (Double.isNaN(value) || Double.isInfinite(value)) return 0.0;
        return Math.round(value * 10.0) / 10.0;
    }
}

