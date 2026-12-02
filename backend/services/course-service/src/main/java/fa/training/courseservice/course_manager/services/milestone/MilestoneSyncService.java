package fa.training.courseservice.course_manager.services.milestone;

import java.time.DayOfWeek;
import java.time.YearMonth;
import java.util.Arrays;
import fa.training.courseservice.course_manager.services.class_activity.ClassActivityService;
import fa.training.courseservice.course_manager.enums.ClassActivityAction;
import fa.training.courseservice.exception.BadRequestException;
import fa.training.courseservice.course_manager.dtos.requests.ClassMilestoneRequest;
import fa.training.courseservice.course_manager.dtos.requests.ClassMilestoneTopicRequest;
import fa.training.courseservice.course_manager.dtos.responses.ClassMilestoneResponse;
import fa.training.courseservice.course_manager.dtos.responses.ClassMilestoneTopicResponse;
import fa.training.courseservice.course_manager.entites.CalendarBlock;
import fa.training.courseservice.course_manager.entites.CalendarDay;
import fa.training.courseservice.course_manager.entites.CalendarVersion;
import fa.training.courseservice.course_manager.entites.ClassMilestone;
import fa.training.courseservice.course_manager.entites.ClassMilestoneTopic;
import fa.training.courseservice.course_manager.entites.Enrollment;
import fa.training.courseservice.course_manager.entites.EnrollmentMilestone;
import fa.training.courseservice.course_manager.entites.ScheduledActivity;
import fa.training.courseservice.course_manager.entites.TrainingClass;
import fa.training.courseservice.course_manager.enums.CheckpointType;
import fa.training.courseservice.course_manager.enums.EnrollmentMilestoneStatus;
import fa.training.courseservice.course_manager.enums.EnrollmentStatus;
import fa.training.courseservice.course_manager.enums.MilestoneStatus;
import fa.training.courseservice.course_manager.enums.MilestoneTopicFlag;
import fa.training.courseservice.course_manager.dtos.requests.ClassMilestonesUpdateRequest;
import fa.training.courseservice.course_manager.dtos.requests.ClassOperatingInfoUpdateRequest;
import fa.training.courseservice.course_manager.dtos.responses.ClassMilestoneOverviewResponse;
import fa.training.courseservice.course_manager.enums.CalendarBlockType;
import fa.training.courseservice.course_manager.enums.CalendarStatus;
import fa.training.courseservice.course_manager.repositories.CalendarBlockRepository;
import fa.training.courseservice.course_manager.repositories.CalendarVersionRepository;
import fa.training.courseservice.course_manager.repositories.TrainingClassRepository;
import fa.training.courseservice.course_manager.services.calendar.CalendarSchedulerService;
import fa.training.courseservice.course_manager.repositories.ClassMilestoneRepository;
import fa.training.courseservice.course_manager.repositories.ClassMilestoneTopicRepository;
import fa.training.courseservice.course_manager.repositories.EnrollmentMilestoneRepository;
import fa.training.courseservice.course_manager.repositories.EnrollmentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Service quản lý sinh đề xuất Milestone từ Calendar,
 * lưu cấu hình Milestone và phản ánh (Reflect) xuống từng học viên (EnrollmentMilestone).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class MilestoneSyncService {

    private final ClassMilestoneRepository classMilestoneRepository;
    private final ClassMilestoneTopicRepository classMilestoneTopicRepository;
    private final EnrollmentMilestoneRepository enrollmentMilestoneRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final TrainingClassRepository trainingClassRepository;
    private final CalendarVersionRepository calendarVersionRepository;
    private final CalendarBlockRepository calendarBlockRepository;
    private final CalendarSchedulerService calendarSchedulerService;
    private final ClassActivityService classActivityService;

    private static final DateTimeFormatter MONTH_KEY_FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM");
    private static final DateTimeFormatter MONTH_NAME_FORMATTER = DateTimeFormatter.ofPattern("MMM - yyyy", Locale.US);

    /**
     * Sinh đề xuất Milestone từ danh sách các CalendarBlock (Wizard Step 1).
     * Gom nhóm block theo tháng (yyyy-MM) và kế thừa cấu hình từ milestone cũ nếu có.
     */
    @Transactional(readOnly = true)
    public List<ClassMilestoneResponse> proposeMilestonesFromCalendar(CalendarVersion version) {
        List<ClassMilestoneResponse> result = new ArrayList<>();
        if (version == null || version.getCalendarBlocks() == null || version.getCalendarBlocks().isEmpty()) {
            return result;
        }

        Long classId = version.getTrainingClass().getId();
        // Lấy danh sách milestone hiện có của lớp để so khớp kế thừa
        List<ClassMilestone> existingMilestones = classMilestoneRepository.findByTrainingClassIdAndIsActiveTrueAndTrainingClassIsActiveTrueOrderByStartDateAsc(classId);
        Map<String, ClassMilestone> existingMilestoneMap = new HashMap<>();
        Map<String, ClassMilestoneTopic> existingTopicMap = new HashMap<>();

        for (ClassMilestone cm : existingMilestones) {
            existingMilestoneMap.put(cm.getMilestoneKey(), cm);
            for (ClassMilestoneTopic cmt : cm.getTopics().stream().filter(e -> Boolean.TRUE.equals(e.getIsActive())).toList()) {
                String tKey = cm.getMilestoneKey() + "_" + cmt.getTopicCode() + "_" + cmt.getTopicVersion();
                existingTopicMap.put(tKey, cmt);
            }
        }

        // 1. Gom các CalendarBlock theo tháng (yyyy-MM)
        Map<String, List<CalendarBlock>> blocksByMonth = new LinkedHashMap<>();
        for (CalendarBlock block : version.getCalendarBlocks()) {
            LocalDate bStart = block.getStartDate();
            if (bStart == null && !block.getCalendarDays().isEmpty()) {
                bStart = block.getCalendarDays().get(0).getLearningDate();
            }
            if (bStart == null) continue;

            String monthKey = bStart.format(MONTH_KEY_FORMATTER);
            blocksByMonth.computeIfAbsent(monthKey, k -> new ArrayList<>()).add(block);
        }

        int orderIdx = 1;
        for (Map.Entry<String, List<CalendarBlock>> entry : blocksByMonth.entrySet()) {
            String monthKey = entry.getKey();
            List<CalendarBlock> monthBlocks = entry.getValue();

            // Tính min start date và max end date của kỳ
            LocalDate minStart = null;
            LocalDate maxEnd = null;
            for (CalendarBlock b : monthBlocks) {
                LocalDate bStart = b.getStartDate();
                LocalDate bEnd = b.getEndDate();
                if (minStart == null || (bStart != null && bStart.isBefore(minStart))) minStart = bStart;
                if (maxEnd == null || (bEnd != null && bEnd.isAfter(maxEnd))) maxEnd = bEnd;
            }

            // Với kỳ theo tháng (yyyy-MM), ngày kết thúc chuẩn của kỳ là ngày cuối tháng đó
            LocalDate milestoneEnd = maxEnd;
            try {
                YearMonth ym = YearMonth.parse(monthKey);
                LocalDate endOfMonth = ym.atEndOfMonth();
                if (minStart != null && !endOfMonth.isBefore(minStart)) {
                    milestoneEnd = endOfMonth;
                }
            } catch (Exception ignored) {}

            ClassMilestone existing = existingMilestoneMap.get(monthKey);
            String displayName = minStart != null ? minStart.format(MONTH_NAME_FORMATTER) : monthKey;

            ClassMilestoneResponse.ClassMilestoneResponseBuilder mBuilder = ClassMilestoneResponse.builder()
                    .id(existing != null ? existing.getId() : null)
                    .milestoneKey(monthKey)
                    .name(existing != null ? existing.getName() : displayName)
                    .startDate(minStart)
                    .endDate(milestoneEnd)
                    .checkpointType(existing != null ? existing.getCheckpointType() : CheckpointType.STANDARD)
                    .salaryPaid(existing != null ? existing.getSalaryPaid() : false)
                    .baselined(existing != null ? existing.getBaselined() : false)
                    .orderIndex(orderIdx++)
                    .status(MilestoneStatus.PENDING);

            List<ClassMilestoneTopicResponse> topicResponses = new ArrayList<>();
            for (CalendarBlock b : monthBlocks) {
                boolean isEvent = b.getBlockType() == CalendarBlockType.EVENT;
                String code = b.getClassTopic() != null && b.getClassTopic().getTopic() != null
                        ? b.getClassTopic().getTopic().getCode() : (isEvent ? "EVENT_" + b.getId() : "TOPIC_" + b.getId());
                String ver = b.getClassTopic() != null && b.getClassTopic().getTopic() != null
                        ? b.getClassTopic().getTopic().getVersion() : "1.0";
                String title = b.getTitle();

                // Tính tổng thời lượng học (Weighted Number tính bằng phút)
                int totalMinutes = 0;
                if (!isEvent) {
                for (CalendarDay d : b.getCalendarDays()) {
                    for (ScheduledActivity a : d.getScheduledActivities()) {
                        if (a.getDurationMinutes() != null && a.getDurationMinutes() > 0) {
                            totalMinutes += a.getDurationMinutes();
                        }
                    }
                }
                // Nếu chưa có activity chi tiết, tính theo số ngày làm việc * 480 phút (8h/ngày)
                if (totalMinutes == 0) {
                    if (b.getStartDate() != null && b.getEndDate() != null) {
                        totalMinutes = (int) calculateWorkingDays(b.getStartDate(), b.getEndDate()) * 480;
                    } else {
                        totalMinutes = Math.max(1, b.getCalendarDays().size()) * 480;
                    }
                }

                }

                String topicKey = monthKey + "_" + code + "_" + ver;
                ClassMilestoneTopic existingTopic = existingTopicMap.get(topicKey);

                // Xác định cờ NEW hoặc OVER_SCHEDULED
                MilestoneTopicFlag flag = MilestoneTopicFlag.NONE;
                if (existingTopic == null) {
                    flag = MilestoneTopicFlag.NEW;
                }
                if (minStart != null && milestoneEnd != null && b.getStartDate() != null && b.getEndDate() != null) {
                    if (b.getStartDate().isBefore(minStart) || b.getEndDate().isAfter(milestoneEnd)) {
                        flag = MilestoneTopicFlag.OVER_SCHEDULED;
                    }
                }

                ClassMilestoneTopicResponse topicResp = ClassMilestoneTopicResponse.builder()
                        .id(existingTopic != null ? existingTopic.getId() : null)
                        .topicCode(code)
                        .topicVersion(ver)
                        .topicName(title)
                        .startDate(b.getStartDate() != null ? b.getStartDate() : minStart)
                        .endDate(b.getEndDate() != null ? b.getEndDate() : maxEnd)
                        .maxScore(isEvent ? 0.0 : (existingTopic != null ? existingTopic.getMaxScore() : 10.0))
                        .passingScore(isEvent ? 0.0 : (existingTopic != null ? existingTopic.getPassingScore() : 6.0))
                        .weightedNumber(isEvent ? 0 : (existingTopic != null ? existingTopic.getWeightedNumber() : totalMinutes))
                        .calendarBlockId(b.getId())
                        .blockType(b.getBlockType() != null ? b.getBlockType() : CalendarBlockType.TOPIC)
                        .flag(flag)
                        .build();

                topicResponses.add(topicResp);
            }

            mBuilder.topics(topicResponses);
            result.add(mBuilder.build());
        }

        return result;
    }

    /**
     * Lưu cấu hình ClassMilestone và ClassMilestoneTopic từ request payload khi Activate.
     */
    @Transactional
    public List<ClassMilestone> saveMilestonesFromRequest(TrainingClass trainingClass,
                                                          Long versionId,
                                                          List<ClassMilestoneRequest> requests,
                                                          CalendarVersion calendarVersion) {
        List<ClassMilestone> savedMilestones = new ArrayList<>();
        if (requests == null || requests.isEmpty()) {
            // Nếu không truyền lên, tự sinh đề xuất mặc định từ CalendarVersion
            List<ClassMilestoneResponse> proposed = proposeMilestonesFromCalendar(calendarVersion);
            requests = convertToRequests(proposed);
        }

        // Validate payload
        for (ClassMilestoneRequest mr : requests) {
            if (mr.getStartDate() == null || mr.getEndDate() == null) {
                throw new BadRequestException("Start Date and End Date cannot be empty for milestone: " + mr.getName());
            }
            if (mr.getStartDate().isAfter(mr.getEndDate())) {
                throw new BadRequestException("Start Date cannot be after End Date for milestone: " + mr.getName());
            }

            // Check Salary Paid rule
            if (mr.getId() != null) {
                ClassMilestone oldCm = classMilestoneRepository.findById(mr.getId()).filter(e -> Boolean.TRUE.equals(e.getIsActive())).orElse(null);
                if (oldCm != null && Boolean.TRUE.equals(oldCm.getSalaryPaid())) {
                    if (!oldCm.getStartDate().equals(mr.getStartDate()) || !oldCm.getEndDate().equals(mr.getEndDate())) {
                        throw new BadRequestException("Cannot modify dates of milestone '" + oldCm.getName()
                                + "' because training allowance has already been disbursed (Salary Paid = Yes).");
                    }
                }
            }
        }

        int orderIdx = 1;
        for (ClassMilestoneRequest mr : requests) {
            ClassMilestone cm = null;
            if (mr.getId() != null) {
                cm = classMilestoneRepository.findById(mr.getId()).filter(e -> Boolean.TRUE.equals(e.getIsActive())).orElse(null);
            }
            if (cm == null) {
                cm = classMilestoneRepository.findByTrainingClassIdAndMilestoneKey(
                        trainingClass.getId(), mr.getMilestoneKey()).orElse(null);
            }
            if (cm == null) {
                cm = new ClassMilestone();
                cm.setTrainingClass(trainingClass);
                cm.setMilestoneKey(mr.getMilestoneKey());
            }

            cm.setIsActive(true);
            cm.setName(mr.getName());
            cm.setStartDate(mr.getStartDate());
            cm.setEndDate(mr.getEndDate());
            cm.setCheckpointType(mr.getCheckpointType() != null ? mr.getCheckpointType() : CheckpointType.STANDARD);
            cm.setSalaryPaid(mr.getSalaryPaid() != null ? mr.getSalaryPaid() : false);
            cm.setBaselined(mr.getBaselined() != null ? mr.getBaselined() : false);
            cm.setOrderIndex(orderIdx++);
            cm.setSourceCalendarVersionId(versionId);

            // Xác định trạng thái tiến độ hiện tại
            LocalDate today = LocalDate.now();
            if (today.isBefore(cm.getStartDate())) {
                cm.setStatus(MilestoneStatus.PENDING);
            } else if (today.isAfter(cm.getEndDate())) {
                cm.setStatus(MilestoneStatus.COMPLETED);
            } else {
                cm.setStatus(MilestoneStatus.IN_PROGRESS);
            }

            if (cm.getId() == null) {
                cm = classMilestoneRepository.save(cm);
            }

            // Cập nhật topics con trực tiếp trên collection của cm để tránh lỗi orphanRemoval dereference
            if (cm.getTopics() == null) {
                cm.setTopics(new ArrayList<>());
            }

            if (mr.getTopics() != null && !mr.getTopics().isEmpty()) {
                Set<String> processedKeys = new HashSet<>();
                for (ClassMilestoneTopicRequest tr : mr.getTopics()) {
                    boolean isEvent = tr.getBlockType() == CalendarBlockType.EVENT;
                    if (!isEvent && tr.getPassingScore() != null && tr.getMaxScore() != null
                            && tr.getPassingScore() > tr.getMaxScore()) {
                        throw new BadRequestException("Passing score cannot be greater than max score for topic: " + tr.getTopicName());
                    }

                    String ver = tr.getTopicVersion() != null ? tr.getTopicVersion() : "1.0";
                    String key = tr.getTopicCode() + "___" + ver;
                    processedKeys.add(key);

                    // Tìm topic đã có trong collection hiện tại của cm
                    ClassMilestoneTopic cmt = cm.getTopics().stream()
                            .filter(t -> (tr.getId() != null && tr.getId().equals(t.getId()))
                                    || (tr.getTopicCode() != null && tr.getTopicCode().equals(t.getTopicCode())
                                    && ver.equals(t.getTopicVersion())))
                            .findFirst()
                            .orElse(null);

                    if (cmt == null) {
                        cmt = classMilestoneTopicRepository.findByClassMilestoneIdAndTopicCodeAndTopicVersion(cm.getId(), tr.getTopicCode(), ver).orElseGet(ClassMilestoneTopic::new);
                        cmt.setClassMilestone(cm);
                        cmt.setTopicCode(tr.getTopicCode());
                        cmt.setTopicVersion(ver);
                        cm.getTopics().add(cmt);
                    }

                    cmt.setIsActive(true);
                    cmt.setTopicName(tr.getTopicName());
                    cmt.setBlockType(tr.getBlockType() != null ? tr.getBlockType() : (isEvent ? CalendarBlockType.EVENT : CalendarBlockType.TOPIC));
                    cmt.setStartDate(tr.getStartDate() != null ? tr.getStartDate() : cm.getStartDate());
                    cmt.setEndDate(tr.getEndDate() != null ? tr.getEndDate() : cm.getEndDate());
                    cmt.setMaxScore(isEvent ? 0.0 : (tr.getMaxScore() != null ? tr.getMaxScore() : 10.0));
                    cmt.setPassingScore(isEvent ? 0.0 : (tr.getPassingScore() != null ? tr.getPassingScore() : 6.0));
                    int wNum = 0;
                    if (!isEvent) {
                        wNum = tr.getWeightedNumber() != null && tr.getWeightedNumber() > 0
                            ? tr.getWeightedNumber()
                            : (cmt.getStartDate() != null && cmt.getEndDate() != null
                                ? (int) calculateWorkingDays(cmt.getStartDate(), cmt.getEndDate()) * 480
                                : 480);
                    }
                    cmt.setWeightedNumber(wNum);

                    // Liên kết calendarBlock nếu có
                    if (tr.getCalendarBlockId() != null) {
                        calendarBlockRepository.findById(tr.getCalendarBlockId()).filter(e -> Boolean.TRUE.equals(e.getIsActive())).ifPresent(cmt::setCalendarBlock);
                    } else if (cmt.getCalendarBlock() == null && calendarVersion != null && calendarVersion.getCalendarBlocks() != null) {
                        calendarVersion.getCalendarBlocks().stream()
                                .filter(b -> (b.getClassTopic() != null && b.getClassTopic().getTopic() != null
                                        && tr.getTopicCode() != null && tr.getTopicCode().equalsIgnoreCase(b.getClassTopic().getTopic().getCode()))
                                        || (b.getTitle() != null && tr.getTopicName() != null && b.getTitle().equalsIgnoreCase(tr.getTopicName())))
                                .findFirst()
                                .ifPresent(cmt::setCalendarBlock);
                    }

                    // Cờ cảnh báo
                    MilestoneTopicFlag flag = MilestoneTopicFlag.NONE;
                    if (cmt.getStartDate().isBefore(cm.getStartDate()) || cmt.getEndDate().isAfter(cm.getEndDate())) {
                        flag = MilestoneTopicFlag.OVER_SCHEDULED;
                    }
                    cmt.setFlag(flag);
                }

                // Xóa những topic cũ không còn xuất hiện trong request
                cm.getTopics().removeIf(t -> {
                    String ver = t.getTopicVersion() != null ? t.getTopicVersion() : "1.0";
                    String key = t.getTopicCode() + "___" + ver;
                    boolean removed = !processedKeys.contains(key);
                    if (removed) t.setIsActive(false);
                    return removed;
                });
            } else {
                cm.getTopics().forEach(topic -> topic.setIsActive(false));
                cm.getTopics().clear();
            }

            cm = classMilestoneRepository.save(cm);
            savedMilestones.add(cm);
        }

        return savedMilestones;
    }

    /**
     * Phản ánh cột mốc sang từng học viên theo Trainee Reflection Matrix (Ma trận mục 5.6).
     * Đảm bảo Idempotent, không ghi đè kết quả đã có, xử lý đúng Late-join, Deferred, Dropout.
     */
    @Transactional
    public int reflectMilestonesToTrainees(TrainingClass trainingClass, List<ClassMilestone> milestones) {
        if (milestones == null || milestones.isEmpty()) return 0;

        List<Enrollment> enrollments = enrollmentRepository.findByTrainingClassId(trainingClass.getId());
        if (enrollments == null || enrollments.isEmpty()) return 0;

        LocalDate today = LocalDate.now();
        int affectedCount = 0;

        for (Enrollment enrollment : enrollments) {
            EnrollmentStatus eStatus = enrollment.getStatus();
            LocalDate enrolledDate = enrollment.getEnrolledDate() != null
                    ? enrollment.getEnrolledDate() : trainingClass.getActualStartDate();
            LocalDate endedDate = enrollment.getEndedDate();

            for (ClassMilestone milestone : milestones) {
                // Tính khoảng ngày hiệu lực riêng của học viên
                LocalDate effectiveStart = milestone.getStartDate();
                if (enrolledDate != null && enrolledDate.isAfter(effectiveStart)) {
                    effectiveStart = enrolledDate;
                }

                LocalDate effectiveEnd = milestone.getEndDate();
                if (endedDate != null && endedDate.isBefore(effectiveEnd)) {
                    effectiveEnd = endedDate;
                }

                Optional<EnrollmentMilestone> existingOpt = enrollmentMilestoneRepository
                        .findByEnrollmentIdAndClassMilestoneId(enrollment.getId(), milestone.getId());

                EnrollmentMilestone em = existingOpt.orElseGet(() -> {
                    EnrollmentMilestone newEm = new EnrollmentMilestone();
                    newEm.setEnrollment(enrollment);
                    newEm.setClassMilestone(milestone);
                    return newEm;
                });

                // Cập nhật ngày hiệu lực
                em.setIsActive(true);
                em.setStartDate(effectiveStart);
                em.setEndDate(effectiveEnd);

                // Xác định trạng thái theo Trainee Reflection Matrix:
                if (eStatus == EnrollmentStatus.DEFERRED) {
                    // Học viên bảo lưu: giữ nguyên kết quả cũ, đánh dấu DEFERRED
                    if (existingOpt.isEmpty() || em.getStatus() != EnrollmentMilestoneStatus.PASSED) {
                        em.setStatus(EnrollmentMilestoneStatus.DEFERRED);
                    }
                } else if (eStatus == EnrollmentStatus.DROPPED_OUT) {
                    // Học viên thôi học: nếu mốc bắt đầu sau ngày thôi học thì không tạo
                    if (endedDate != null && milestone.getStartDate().isAfter(endedDate)) {
                        continue;
                    }
                    if (existingOpt.isEmpty() || em.getStatus() != EnrollmentMilestoneStatus.PASSED) {
                        em.setStatus(EnrollmentMilestoneStatus.DROPPED);
                    }
                } else {
                    // Học viên ACTIVE
                    if (enrolledDate != null && enrolledDate.isAfter(milestone.getEndDate())) {
                        // Late join sau khi kỳ đã kết thúc -> Miễn học (EXEMPTED)
                        em.setStatus(EnrollmentMilestoneStatus.EXEMPTED);
                    } else {
                        // Bảo toàn trạng thái nếu đã PASSED hoặc FAILED trước đó
                        if (em.getStatus() != EnrollmentMilestoneStatus.PASSED && em.getStatus() != EnrollmentMilestoneStatus.FAILED) {
                            if (today.isBefore(effectiveStart)) {
                                em.setStatus(EnrollmentMilestoneStatus.NOT_STARTED);
                            } else if (today.isAfter(effectiveEnd)) {
                                em.setStatus(EnrollmentMilestoneStatus.PASSED);
                            } else {
                                em.setStatus(EnrollmentMilestoneStatus.IN_PROGRESS);
                            }
                        }
                    }
                }

                enrollmentMilestoneRepository.save(em);
            }
            affectedCount++;
        }

        return affectedCount;
    }

    private List<ClassMilestoneRequest> convertToRequests(List<ClassMilestoneResponse> responses) {
        List<ClassMilestoneRequest> list = new ArrayList<>();
        if (responses == null) return list;
        for (ClassMilestoneResponse r : responses) {
            ClassMilestoneRequest req = ClassMilestoneRequest.builder()
                    .id(r.getId())
                    .milestoneKey(r.getMilestoneKey())
                    .name(r.getName())
                    .startDate(r.getStartDate())
                    .endDate(r.getEndDate())
                    .checkpointType(r.getCheckpointType())
                    .salaryPaid(r.getSalaryPaid())
                    .baselined(r.getBaselined())
                    .orderIndex(r.getOrderIndex())
                    .build();

            List<ClassMilestoneTopicRequest> topics = new ArrayList<>();
            if (r.getTopics() != null) {
                for (ClassMilestoneTopicResponse tr : r.getTopics()) {
                    topics.add(ClassMilestoneTopicRequest.builder()
                            .id(tr.getId())
                            .topicCode(tr.getTopicCode())
                            .topicVersion(tr.getTopicVersion())
                            .topicName(tr.getTopicName())
                            .startDate(tr.getStartDate())
                            .endDate(tr.getEndDate())
                            .maxScore(tr.getMaxScore())
                            .passingScore(tr.getPassingScore())
                            .weightedNumber(tr.getWeightedNumber())
                            .calendarBlockId(tr.getCalendarBlockId())
                            .blockType(tr.getBlockType())
                            .build());
                }
            }
            req.setTopics(topics);
            list.add(req);
        }
        return list;
    }

    /**
     * Đồng bộ ngày bắt đầu và ngày kết thúc từ ClassMilestoneTopic ngược lại CalendarBlock
     * theo cơ chế Hybrid FAMS Domino Scheduling:
     * 1. Xác định các block có ngày bắt đầu được người dùng thay đổi.
     * 2. Gọi thuật toán Domino (recalculateCascadeWithOverrides) để dải lại các ngày học theo SlotPattern
     *    và tự động đẩy (cascade) các môn tiếp theo nếu có xung đột, bảo toàn 100% thời lượng của môn.
     * 3. Đồng bộ ngày tính toán được ngược lại ClassMilestoneTopic và gán cờ OVER_SCHEDULED chính xác.
     */
    @Transactional
    public void syncMilestonesToCalendarBlocks(CalendarVersion version, List<ClassMilestone> milestones) {
        if (version == null || version.getCalendarBlocks() == null || version.getCalendarBlocks().isEmpty()) {
            return;
        }
        if (milestones == null || milestones.isEmpty()) {
            return;
        }

        List<CalendarBlock> blocks = version.getCalendarBlocks();
        Map<Long, LocalDate> blockStartDateOverrides = new HashMap<>();

        // 1. So khớp topic trong request với CalendarBlock và tìm các ngày bắt đầu bị thay đổi
        for (ClassMilestone cm : milestones) {
            if (cm.getTopics() == null) continue;
            for (ClassMilestoneTopic cmt : cm.getTopics().stream().filter(e -> Boolean.TRUE.equals(e.getIsActive())).toList()) {
                if (cmt.getStartDate() == null) continue;

                CalendarBlock matchedBlock = findMatchingBlock(blocks, cmt);
                if (matchedBlock != null) {
                    cmt.setCalendarBlock(matchedBlock);
                    if (matchedBlock.getStartDate() == null || !matchedBlock.getStartDate().equals(cmt.getStartDate())) {
                        blockStartDateOverrides.put(matchedBlock.getId(), cmt.getStartDate());
                    }
                }
            }
        }

        // 2. Chạy thuật toán Domino nếu có ngày bị thay đổi
        Long academyBrandId = version.getTrainingClass() != null && version.getTrainingClass().getAcademyBrand() != null
                ? version.getTrainingClass().getAcademyBrand().getId() : null;

        if (!blockStartDateOverrides.isEmpty()) {
            calendarSchedulerService.recalculateCascadeWithOverrides(version, blockStartDateOverrides, academyBrandId);
            calendarBlockRepository.saveAll(version.getCalendarBlocks());
            calendarVersionRepository.save(version);
        }

        // 3. Cập nhật lại ngày đã được tính toán (bao gồm cả các môn bị dời domino) vào ClassMilestoneTopic
        for (ClassMilestone cm : milestones) {
            if (cm.getTopics() == null) continue;
            for (ClassMilestoneTopic cmt : cm.getTopics().stream().filter(e -> Boolean.TRUE.equals(e.getIsActive())).toList()) {
                CalendarBlock matchedBlock = findMatchingBlock(blocks, cmt);
                if (matchedBlock != null && matchedBlock.getStartDate() != null && matchedBlock.getEndDate() != null) {
                    cmt.setCalendarBlock(matchedBlock);
                    cmt.setStartDate(matchedBlock.getStartDate());
                    cmt.setEndDate(matchedBlock.getEndDate());

                    // Cờ cảnh báo Over-scheduled Topic
                    MilestoneTopicFlag flag = MilestoneTopicFlag.NONE;
                    if (cm.getStartDate() != null && cm.getEndDate() != null) {
                        if (cmt.getStartDate().isBefore(cm.getStartDate()) || cmt.getEndDate().isAfter(cm.getEndDate())) {
                            flag = MilestoneTopicFlag.OVER_SCHEDULED;
                        }
                    }
                    cmt.setFlag(flag);
                    classMilestoneTopicRepository.save(cmt);
                }
            }
        }

        // 4. Cập nhật lại Actual Start Date và Actual End Date của TrainingClass
        LocalDate minStart = null;
        LocalDate maxEnd = null;
        for (CalendarBlock b : blocks) {
            if (b.getStartDate() != null && (minStart == null || b.getStartDate().isBefore(minStart))) {
                minStart = b.getStartDate();
            }
            if (b.getEndDate() != null && (maxEnd == null || b.getEndDate().isAfter(maxEnd))) {
                maxEnd = b.getEndDate();
            }
        }

        TrainingClass clazz = version.getTrainingClass();
        if (clazz != null) {
            if (minStart != null) clazz.setActualStartDate(minStart);
            if (maxEnd != null) clazz.setActualEndDate(maxEnd);
            trainingClassRepository.save(clazz);
        }
    }

    private CalendarBlock findMatchingBlock(List<CalendarBlock> blocks, ClassMilestoneTopic cmt) {
        if (blocks == null || cmt == null) return null;
        if (cmt.getCalendarBlock() != null && cmt.getCalendarBlock().getId() != null) {
            CalendarBlock byId = blocks.stream()
                    .filter(b -> b.getId().equals(cmt.getCalendarBlock().getId()))
                    .findFirst().orElse(null);
            if (byId != null) return byId;
        }
        if (cmt.getTopicCode() != null) {
            CalendarBlock byCode = blocks.stream()
                    .filter(b -> b.getClassTopic() != null && b.getClassTopic().getTopic() != null
                            && cmt.getTopicCode().equalsIgnoreCase(b.getClassTopic().getTopic().getCode()))
                    .findFirst().orElse(null);
            if (byCode != null) return byCode;
        }
        if (cmt.getTopicName() != null) {
            return blocks.stream()
                    .filter(b -> b.getTitle() != null && (b.getTitle().equalsIgnoreCase(cmt.getTopicName())
                            || b.getTitle().contains(cmt.getTopicName())))
                    .findFirst().orElse(null);
        }
        return null;
    }

    @Transactional(readOnly = true)
    public ClassMilestoneOverviewResponse getMilestonesOverview(Long classId) {
        TrainingClass clazz = trainingClassRepository.findById(classId).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new BadRequestException("Training class not found with id: " + classId));

        CalendarVersion activeVersion = calendarVersionRepository
                .findFirstByTrainingClassIdAndStatus(classId, CalendarStatus.ACTIVE).orElse(null);

        CalendarVersion displayVersion = activeVersion != null ? activeVersion
                : calendarVersionRepository.findFirstByTrainingClassIdOrderByMajorVersionDescMinorVersionDesc(classId).orElse(null);

        List<ClassMilestone> existingMilestones = classMilestoneRepository.findByTrainingClassIdAndIsActiveTrueAndTrainingClassIsActiveTrueOrderByStartDateAsc(classId);
        List<ClassMilestoneResponse> milestoneResponses;

        if (existingMilestones == null || existingMilestones.isEmpty()) {
            if (displayVersion != null) {
                milestoneResponses = proposeMilestonesFromCalendar(displayVersion);
            } else {
                milestoneResponses = new ArrayList<>();
            }
        } else {
            milestoneResponses = toMilestoneResponses(existingMilestones);
        }

        int totalWeightedNumber = 0;
        for (ClassMilestoneResponse mr : milestoneResponses) {
            if (mr.getTopics() != null) {
                for (ClassMilestoneTopicResponse tr : mr.getTopics()) {
                    if (tr.getBlockType() != CalendarBlockType.EVENT && tr.getWeightedNumber() != null) {
                        totalWeightedNumber += tr.getWeightedNumber();
                    }
                }
            }
        }

        return ClassMilestoneOverviewResponse.builder()
                .classId(clazz.getId())
                .classCode(clazz.getCode())
                .className(clazz.getName())
                .classStatus(clazz.getStatus() != null ? clazz.getStatus().name() : null)
                .actualStartDate(clazz.getActualStartDate())
                .actualEndDate(clazz.getActualEndDate())
                .earlyGraduatedDate(clazz.getEarlyGraduatedDate())
                .topicMarkWeight(clazz.getTopicMarkWeight() != null ? clazz.getTopicMarkWeight() : 70.0)
                .disciplinePointWeight(clazz.getDisciplinePointWeight() != null ? clazz.getDisciplinePointWeight() : 30.0)
                .bonusPointWeight(clazz.getBonusPointWeight() != null ? clazz.getBonusPointWeight() : 10.0)
                .penaltyPointWeight(clazz.getPenaltyPointWeight() != null ? clazz.getPenaltyPointWeight() : 20.0)
                .hasNoAllocationNeeds(Boolean.TRUE.equals(clazz.getHasNoAllocationNeeds()))
                .totalWeightedNumber(totalWeightedNumber)
                .milestones(milestoneResponses)
                .hasActiveCalendar(activeVersion != null)
                .calendarVersionName(displayVersion != null ? displayVersion.getVersion() : null)
                .build();
    }

    private List<?> operatingSnapshot(TrainingClass clazz) {
        return Arrays.asList(clazz.getActualEndDate(), clazz.getEarlyGraduatedDate(),
                clazz.getTopicMarkWeight(), clazz.getDisciplinePointWeight(), clazz.getBonusPointWeight(),
                clazz.getPenaltyPointWeight(), clazz.getHasNoAllocationNeeds());
    }

    private List<?> milestoneSnapshot(Long classId) {
        return classMilestoneRepository.findByTrainingClassIdAndIsActiveTrueAndTrainingClassIsActiveTrueOrderByStartDateAsc(classId).stream().map(m ->
                Arrays.asList(m.getMilestoneKey(), m.getName(), m.getStartDate(), m.getEndDate(),
                        m.getCheckpointType(), m.getSalaryPaid(), m.getBaselined(), m.getOrderIndex(),
                        m.getTopics().stream().map(t -> Arrays.asList(t.getTopicCode(), t.getTopicVersion(),
                                t.getTopicName(), t.getStartDate(), t.getEndDate(), t.getMaxScore(), t.getPassingScore(),
                                t.getWeightedNumber(), t.getBlockType())).toList())).toList();
    }

    @Transactional
    public ClassMilestoneOverviewResponse updateMilestones(Long classId, List<ClassMilestoneRequest> requests) {
        TrainingClass clazz = trainingClassRepository.findById(classId).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new BadRequestException("Training class not found with id: " + classId));

        var before = milestoneSnapshot(classId);

        CalendarVersion activeVersion = calendarVersionRepository
                .findFirstByTrainingClassIdAndStatus(classId, CalendarStatus.ACTIVE).orElse(null);

        CalendarVersion targetVersion = activeVersion != null ? activeVersion
                : calendarVersionRepository.findFirstByTrainingClassIdOrderByMajorVersionDescMinorVersionDesc(classId).orElse(null);

        List<ClassMilestone> savedMilestones = saveMilestonesFromRequest(
                clazz, targetVersion != null ? targetVersion.getId() : null, requests, targetVersion);

        if (activeVersion != null) {
            syncMilestonesToCalendarBlocks(activeVersion, savedMilestones);
        }

        // Tự động phản ánh thay đổi sang học viên
        reflectMilestonesToTrainees(clazz, savedMilestones);

        if (!before.equals(milestoneSnapshot(classId))) {
            classActivityService.recordHistory(clazz, ClassActivityAction.CLASS_MILESTONES_UPDATED,
                    "has updated class milestones.", null);
        }

        return getMilestonesOverview(classId);
    }

    @Transactional
    public ClassMilestoneOverviewResponse updateOperatingInfo(Long classId, ClassOperatingInfoUpdateRequest request) {
        TrainingClass clazz = trainingClassRepository.findById(classId).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new BadRequestException("Training class not found with id: " + classId));

        var before = operatingSnapshot(clazz);

        if (request.getActualEndDate() != null) {
            clazz.setActualEndDate(request.getActualEndDate());
        }
        if (request.getEarlyGraduatedDate() != null) {
            clazz.setEarlyGraduatedDate(request.getEarlyGraduatedDate());
        }
        if (request.getTopicMarkWeight() != null) {
            clazz.setTopicMarkWeight(request.getTopicMarkWeight());
        }
        if (request.getDisciplinePointWeight() != null) {
            clazz.setDisciplinePointWeight(request.getDisciplinePointWeight());
        }
        if (request.getBonusPointWeight() != null) {
            clazz.setBonusPointWeight(request.getBonusPointWeight());
        }
        if (request.getPenaltyPointWeight() != null) {
            clazz.setPenaltyPointWeight(request.getPenaltyPointWeight());
        }
        if (request.getHasNoAllocationNeeds() != null) {
            clazz.setHasNoAllocationNeeds(request.getHasNoAllocationNeeds());
        }

        trainingClassRepository.save(clazz);

        if (!before.equals(operatingSnapshot(clazz))) {
            classActivityService.recordHistory(clazz, ClassActivityAction.CLASS_OPERATING_INFO_UPDATED,
                    "has updated class operating information.", null);
        }

        return getMilestonesOverview(classId);
    }

    /**
     * Tính toán preview hiệu ứng Domino khi thay đổi ngày các môn trong Milestone
     * mà không ghi đè vào cơ sở dữ liệu (Non-destructive In-memory Calculation).
     */
    @Transactional(readOnly = true)
    public ClassMilestoneOverviewResponse previewMilestones(Long classId, List<ClassMilestoneRequest> requests) {
        TrainingClass clazz = trainingClassRepository.findById(classId).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new BadRequestException("Training class not found with id: " + classId));

        CalendarVersion activeVersion = calendarVersionRepository
                .findFirstByTrainingClassIdAndStatus(classId, CalendarStatus.ACTIVE).orElse(null);

        CalendarVersion targetVersion = activeVersion != null ? activeVersion
                : calendarVersionRepository.findFirstByTrainingClassIdOrderByMajorVersionDescMinorVersionDesc(classId).orElse(null);

        if (targetVersion == null || requests == null || requests.isEmpty()) {
            return getMilestonesOverview(classId);
        }

        // Tạo bản copy in-memory của targetVersion và blocks để tính preview mà không commit DB
        CalendarVersion tempVersion = CalendarVersion.builder()
                .id(targetVersion.getId())
                .trainingClass(clazz)
                .version(targetVersion.getVersion())
                .calendarName(targetVersion.getCalendarName())
                .status(targetVersion.getStatus())
                .classStartDate(targetVersion.getClassStartDate())
                .actualLearningStartDate(targetVersion.getActualLearningStartDate())
                .calendarBlocks(new ArrayList<>())
                .build();

        Map<Long, LocalDate> blockStartDateOverrides = new HashMap<>();

        for (CalendarBlock origBlock : targetVersion.getCalendarBlocks()) {
            CalendarBlock copyBlock = CalendarBlock.builder()
                    .id(origBlock.getId())
                    .calendarVersion(tempVersion)
                    .classTopic(origBlock.getClassTopic())
                    .blockType(origBlock.getBlockType())
                    .title(origBlock.getTitle())
                    .sequenceNo(origBlock.getSequenceNo())
                    .slotPattern(origBlock.getSlotPattern())
                    .startDate(origBlock.getStartDate())
                    .endDate(origBlock.getEndDate())
                    .calendarDays(new ArrayList<>())
                    .build();

            if (origBlock.getCalendarDays() != null) {
                for (CalendarDay origDay : origBlock.getCalendarDays()) {
                    copyBlock.getCalendarDays().add(CalendarDay.builder()
                            .id(origDay.getId())
                            .calendarBlock(copyBlock)
                            .dayNo(origDay.getDayNo())
                            .name(origDay.getName())
                            .date(origDay.getDate())
                            .dayOfWeek(origDay.getDayOfWeek())
                            .isOffDay(origDay.getIsOffDay())
                            .isFixedDate(origDay.getIsFixedDate())
                            .build());
                }
            }
            tempVersion.getCalendarBlocks().add(copyBlock);
        }

        // Tìm các block có ngày bắt đầu thay đổi từ requests
        for (ClassMilestoneRequest mr : requests) {
            if (mr.getTopics() == null) continue;
            for (ClassMilestoneTopicRequest tr : mr.getTopics()) {
                if (tr.getStartDate() == null) continue;
                for (CalendarBlock b : tempVersion.getCalendarBlocks()) {
                    boolean match = (tr.getCalendarBlockId() != null && tr.getCalendarBlockId().equals(b.getId()))
                            || (b.getClassTopic() != null && b.getClassTopic().getTopic() != null
                            && tr.getTopicCode() != null && tr.getTopicCode().equalsIgnoreCase(b.getClassTopic().getTopic().getCode()))
                            || (b.getTitle() != null && tr.getTopicName() != null && b.getTitle().equalsIgnoreCase(tr.getTopicName()));
                    if (match) {
                        if (b.getStartDate() == null || !b.getStartDate().equals(tr.getStartDate())) {
                            blockStartDateOverrides.put(b.getId(), tr.getStartDate());
                        }
                    }
                }
            }
        }

        Long academyBrandId = clazz.getAcademyBrand() != null ? clazz.getAcademyBrand().getId() : null;
        if (!blockStartDateOverrides.isEmpty()) {
            calendarSchedulerService.recalculateCascadeWithOverrides(tempVersion, blockStartDateOverrides, academyBrandId);
        }

        // Tạo preview response từ tempVersion và requests
        List<ClassMilestoneResponse> milestoneResponses = new ArrayList<>();
        int totalWeightedNumber = 0;

        for (ClassMilestoneRequest mr : requests) {
            List<ClassMilestoneTopicResponse> topicResponses = new ArrayList<>();
            if (mr.getTopics() != null) {
                for (ClassMilestoneTopicRequest tr : mr.getTopics()) {
                    LocalDate start = tr.getStartDate();
                    LocalDate end = tr.getEndDate();
                    Long blockId = tr.getCalendarBlockId();

                    for (CalendarBlock b : tempVersion.getCalendarBlocks()) {
                        boolean match = (tr.getCalendarBlockId() != null && tr.getCalendarBlockId().equals(b.getId()))
                                || (b.getClassTopic() != null && b.getClassTopic().getTopic() != null
                                && tr.getTopicCode() != null && tr.getTopicCode().equalsIgnoreCase(b.getClassTopic().getTopic().getCode()))
                                || (b.getTitle() != null && tr.getTopicName() != null && b.getTitle().equalsIgnoreCase(tr.getTopicName()));
                        if (match) {
                            start = b.getStartDate();
                            end = b.getEndDate();
                            blockId = b.getId();
                            break;
                        }
                    }

                    MilestoneTopicFlag flag = MilestoneTopicFlag.NONE;
                    if (mr.getStartDate() != null && mr.getEndDate() != null && start != null && end != null) {
                        if (start.isBefore(mr.getStartDate()) || end.isAfter(mr.getEndDate())) {
                            flag = MilestoneTopicFlag.OVER_SCHEDULED;
                        }
                    }

                    boolean isEvent = tr.getBlockType() == CalendarBlockType.EVENT;
                    int wNum = 0;
                    if (!isEvent) {
                        wNum = tr.getWeightedNumber() != null ? tr.getWeightedNumber() : 480;
                    if (start != null && end != null) {
                        wNum = (int) calculateWorkingDays(start, end) * 480;
                    }
                    totalWeightedNumber += wNum;
                    }

                    topicResponses.add(ClassMilestoneTopicResponse.builder()
                            .id(tr.getId())
                            .topicCode(tr.getTopicCode())
                            .topicVersion(tr.getTopicVersion())
                            .topicName(tr.getTopicName())
                            .startDate(start)
                            .endDate(end)
                            .maxScore(isEvent ? 0.0 : (tr.getMaxScore() != null ? tr.getMaxScore() : 10.0))
                            .passingScore(isEvent ? 0.0 : (tr.getPassingScore() != null ? tr.getPassingScore() : 6.0))
                            .weightedNumber(wNum)
                            .calendarBlockId(blockId)
                            .blockType(tr.getBlockType() != null ? tr.getBlockType() : CalendarBlockType.TOPIC)
                            .flag(flag)
                            .build());
                }
            }

            milestoneResponses.add(ClassMilestoneResponse.builder()
                    .id(mr.getId())
                    .milestoneKey(mr.getMilestoneKey())
                    .name(mr.getName())
                    .startDate(mr.getStartDate())
                    .endDate(mr.getEndDate())
                    .checkpointType(mr.getCheckpointType())
                    .salaryPaid(mr.getSalaryPaid())
                    .baselined(mr.getBaselined())
                    .orderIndex(mr.getOrderIndex())
                    .topics(topicResponses)
                    .build());
        }

        return ClassMilestoneOverviewResponse.builder()
                .classId(clazz.getId())
                .classCode(clazz.getCode())
                .className(clazz.getName())
                .classStatus(clazz.getStatus() != null ? clazz.getStatus().name() : null)
                .actualStartDate(tempVersion.getActualLearningStartDate())
                .actualEndDate(clazz.getActualEndDate())
                .earlyGraduatedDate(clazz.getEarlyGraduatedDate())
                .topicMarkWeight(clazz.getTopicMarkWeight() != null ? clazz.getTopicMarkWeight() : 70.0)
                .disciplinePointWeight(clazz.getDisciplinePointWeight() != null ? clazz.getDisciplinePointWeight() : 30.0)
                .bonusPointWeight(clazz.getBonusPointWeight() != null ? clazz.getBonusPointWeight() : 10.0)
                .penaltyPointWeight(clazz.getPenaltyPointWeight() != null ? clazz.getPenaltyPointWeight() : 20.0)
                .hasNoAllocationNeeds(Boolean.TRUE.equals(clazz.getHasNoAllocationNeeds()))
                .totalWeightedNumber(totalWeightedNumber)
                .milestones(milestoneResponses)
                .hasActiveCalendar(activeVersion != null)
                .calendarVersionName(targetVersion.getVersion())
                .build();
    }

    public List<ClassMilestoneResponse> toMilestoneResponses(List<ClassMilestone> milestones) {
        List<ClassMilestoneResponse> list = new ArrayList<>();
        if (milestones == null) return list;

        for (ClassMilestone cm : milestones) {
            List<ClassMilestoneTopicResponse> topicList = new ArrayList<>();
            if (cm.getTopics() != null) {
                for (ClassMilestoneTopic t : cm.getTopics()) {
                    topicList.add(ClassMilestoneTopicResponse.builder()
                            .id(t.getId())
                            .topicCode(t.getTopicCode())
                            .topicVersion(t.getTopicVersion())
                            .topicName(t.getTopicName())
                            .startDate(t.getStartDate())
                            .endDate(t.getEndDate())
                            .maxScore(t.getMaxScore())
                            .passingScore(t.getPassingScore())
                            .weightedNumber(t.getWeightedNumber())
                            .calendarBlockId(t.getCalendarBlock() != null ? t.getCalendarBlock().getId() : null)
                            .blockType(t.getBlockType())
                            .flag(t.getFlag())
                            .build());
                }
            }

            list.add(ClassMilestoneResponse.builder()
                    .id(cm.getId())
                    .milestoneKey(cm.getMilestoneKey())
                    .name(cm.getName())
                    .startDate(cm.getStartDate())
                    .endDate(cm.getEndDate())
                    .checkpointType(cm.getCheckpointType())
                    .salaryPaid(cm.getSalaryPaid())
                    .baselined(cm.getBaselined())
                    .orderIndex(cm.getOrderIndex())
                    .status(cm.getStatus())
                    .topics(topicList)
                    .build());
        }
        return list;
    }

    public static long calculateWorkingDays(LocalDate start, LocalDate end) {
        if (start == null || end == null || start.isAfter(end)) return 1;
        long count = 0;
        LocalDate cur = start;
        while (!cur.isAfter(end)) {
            DayOfWeek dow = cur.getDayOfWeek();
            if (dow != DayOfWeek.SATURDAY && dow != DayOfWeek.SUNDAY) {
                count++;
            }
            cur = cur.plusDays(1);
        }
        return Math.max(1, count);
    }
}
