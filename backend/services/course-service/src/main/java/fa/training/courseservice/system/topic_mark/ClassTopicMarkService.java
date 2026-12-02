package fa.training.courseservice.system.topic_mark;

import fa.training.courseservice.course_manager.entites.ClassTopic;
import fa.training.courseservice.course_manager.entites.Enrollment;
import fa.training.courseservice.course_manager.entites.TopicAssessment;
import fa.training.courseservice.course_manager.entites.TraineeMark;
import fa.training.courseservice.course_manager.enums.EnrollmentStatus;
import fa.training.courseservice.course_manager.repositories.ClassTopicRepository;
import fa.training.courseservice.course_manager.repositories.EnrollmentRepository;
import fa.training.courseservice.course_manager.repositories.TopicAssessmentRepository;
import fa.training.courseservice.course_manager.repositories.TraineeMarkRepository;
import fa.training.courseservice.exception.BadRequestException;
import fa.training.courseservice.system.topic_mark.dto.ClassTopicMarkResponse;
import fa.training.courseservice.system.topic_mark.dto.ClassTopicSummaryResponse;
import fa.training.courseservice.system.topic_mark.dto.SaveTopicMarkItemRequest;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Slf4j
@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ClassTopicMarkService {

    private static final Set<EnrollmentStatus> NON_EDITABLE_STATUSES = Set.of(
            EnrollmentStatus.DROPPED_OUT,
            EnrollmentStatus.TRANSFERRED,
            EnrollmentStatus.REJECTED
    );

    ClassTopicRepository classTopicRepository;
    TopicAssessmentRepository topicAssessmentRepository;
    @lombok.experimental.NonFinal
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    fa.training.courseservice.course_manager.events.CourseDomainEventPublisher eventPublisher;
    EnrollmentRepository enrollmentRepository;
    TraineeMarkRepository traineeMarkRepository;

    public List<ClassTopicSummaryResponse> getTopicsForClass(Long classId) {
        return classTopicRepository.findByTrainingClassIdAndIsActiveTrueAndTrainingClassIsActiveTrueOrderBySequenceNoAsc(classId)
                .stream()
                .map(ct -> ClassTopicSummaryResponse.builder()
                        .classTopicId(ct.getId())
                        .topicId(ct.getTopic().getId())
                        .topicCode(ct.getTopic().getCode())
                        .topicVersion(ct.getTopic().getVersion())
                        .topicName(ct.getTopic().getName())
                        .sequenceNo(ct.getSequenceNo())
                        .build())
                .toList();
    }

    public ClassTopicMarkResponse getGradebook(Long classId, Long topicId) {
        return getMarks(classId, topicId);
    }

    public ClassTopicMarkResponse getMarks(Long classId, Long topicId) {
        // 1. Topic must belong to class
        ClassTopic classTopic = classTopicRepository.findByTrainingClassIdAndIsActiveTrueAndTrainingClassIsActiveTrueOrderBySequenceNoAsc(classId)
                .stream()
                .filter(ct -> ct.getTopic().getId().equals(topicId))
                .findFirst()
                .orElseThrow(() -> new BadRequestException(
                        "Topic " + topicId + " does not belong to class " + classId));

        // 2. Fetch TopicAssessment scheme ordered by orderNo
        List<TopicAssessment> scheme = topicAssessmentRepository.findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(topicId);

        // 3. Passing score from topic or default 6.00
        BigDecimal passingScore = classTopic.getTopic().getPassingScore() != null
                ? classTopic.getTopic().getPassingScore()
                : new BigDecimal("6.00");

        List<ClassTopicMarkResponse.AssessmentColumnResponse> columns = scheme.stream()
                .map(ta -> ClassTopicMarkResponse.AssessmentColumnResponse.builder()
                        .topicAssessmentId(ta.getId())
                        .typeCode(ta.getAssessmentType().getCode())
                        .typeName(ta.getAssessmentType().getName())
                        .weightPercent(ta.getWeightPercent())
                        .quantity(ta.getQuantity())
                        .orderNo(ta.getOrderNo())
                        .build())
                .toList();

        // 4. Fetch enrollments with trainee join-fetched
        List<Enrollment> enrollments = enrollmentRepository.findWithTraineeByClassId(classId);

        // 5. Fetch marks from DB in single join-fetch query
        List<TraineeMark> marks = traineeMarkRepository.findByClassIdAndTopicId(classId, topicId);

        Map<Long, Map<String, BigDecimal>> traineeSlotScores = new HashMap<>();
        for (TraineeMark mark : marks) {
            Long enrollId = mark.getEnrollment().getId();
            String typeCode = mark.getTopicAssessment().getAssessmentType().getCode();
            String key = slotKey(typeCode, mark.getSlotNo());
            traineeSlotScores
                    .computeIfAbsent(enrollId, k -> new LinkedHashMap<>())
                    .put(key, mark.getScore());
        }

        List<ClassTopicMarkResponse.TraineeMarkRowResponse> rows = new ArrayList<>();
        for (Enrollment enrollment : enrollments) {
            Long traineeId = enrollment.getTraineeId();
            boolean editable = enrollment.getStatus() != null && !NON_EDITABLE_STATUSES.contains(enrollment.getStatus());

            Map<String, BigDecimal> componentScores = new LinkedHashMap<>();
            Map<String, BigDecimal> groupAverages = new LinkedHashMap<>();
            BigDecimal totalWeightedSum = BigDecimal.ZERO;
            boolean anyGroupMissing = false;

            for (TopicAssessment ta : scheme) {
                String typeCode = ta.getAssessmentType().getCode();
                BigDecimal groupSum = BigDecimal.ZERO;
                int countScoredSlots = 0;

                for (int slot = 1; slot <= ta.getQuantity(); slot++) {
                    String key = slotKey(typeCode, slot);
                    BigDecimal score = traineeSlotScores
                            .getOrDefault(enrollment.getId(), Collections.emptyMap())
                            .get(key);
                    componentScores.put(key, score);

                    if (score != null) {
                        groupSum = groupSum.add(score);
                        countScoredSlots++;
                    }
                }

                if (countScoredSlots > 0) {
                    BigDecimal groupAvg = groupSum.divide(BigDecimal.valueOf(countScoredSlots), 2, RoundingMode.HALF_UP);
                    groupAverages.put(typeCode, groupAvg);
                    BigDecimal weightedContribution = groupAvg.multiply(ta.getWeightPercent())
                            .divide(BigDecimal.valueOf(100), 4, RoundingMode.HALF_UP);
                    totalWeightedSum = totalWeightedSum.add(weightedContribution);
                } else {
                    groupAverages.put(typeCode, null);
                    anyGroupMissing = true;
                }
            }

            BigDecimal totalTopicGpa = (anyGroupMissing || scheme.isEmpty())
                    ? null
                    : totalWeightedSum.setScale(2, RoundingMode.HALF_UP);

            boolean passed = totalTopicGpa != null && totalTopicGpa.compareTo(passingScore) >= 0;
            boolean isGpaFailure = totalTopicGpa != null && !passed;

            rows.add(ClassTopicMarkResponse.TraineeMarkRowResponse.builder()
                    .enrollmentId(enrollment.getId())
                    .traineeId(traineeId)
                    .fullName(fullName(enrollment))
                    .personalEmail(enrollment.getTraineeEmail())
                    .fptAccount(enrollment.getTraineeAccount())
                    .status(enrollment.getStatus() != null ? enrollment.getStatus().name() : null)
                    .enrollmentStatus(enrollment.getStatus() != null ? enrollment.getStatus().name() : null)
                    .editable(editable)
                    .componentScores(componentScores)
                    .groupAverages(groupAverages)
                    .totalTopicGpa(totalTopicGpa)
                    .finalPracticeComment(null)
                    .passed(passed)
                    .isGpaFailure(isGpaFailure)
                    .build());
        }

        return ClassTopicMarkResponse.builder()
                .classId(classId)
                .topicId(topicId)
                .topicCode(classTopic.getTopic().getCode())
                .topicName(classTopic.getTopic().getName())
                .passingScore(passingScore)
                .columns(columns)
                .rows(rows)
                .build();
    }

    public ClassTopicMarkResponse saveMarks(Long classId, Long topicId, List<SaveTopicMarkItemRequest> items) {
        // Validate topic belongs to class
        if (!classTopicRepository.existsByTrainingClassIdAndTopicId(classId, topicId)) {
            throw new BadRequestException("Topic " + topicId + " does not belong to class " + classId);
        }

        if (items == null || items.isEmpty()) {
            return getMarks(classId, topicId);
        }

        // Validate uniqueness of key (enrollmentId, topicAssessmentId, slotNo) in request payload
        Set<String> itemKeys = new HashSet<>();
        for (SaveTopicMarkItemRequest item : items) {
            String key = item.getEnrollmentId() + "#" + item.getTopicAssessmentId() + "#" + item.getSlotNo();
            if (!itemKeys.add(key)) {
                throw new BadRequestException("Duplicate mark item in request: enrollmentId="
                        + item.getEnrollmentId() + ", topicAssessmentId=" + item.getTopicAssessmentId()
                        + ", slotNo=" + item.getSlotNo());
            }
        }

        // Fetch enrollments of class
        Map<Long, Enrollment> enrollmentMap = enrollmentRepository.findWithTraineeByClassId(classId)
                .stream()
                .collect(Collectors.toMap(Enrollment::getId, Function.identity()));

        // Fetch assessments of topic
        List<TopicAssessment> scheme = topicAssessmentRepository.findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(topicId);
        Map<Long, TopicAssessment> assessmentMap = scheme.stream()
                .collect(Collectors.toMap(TopicAssessment::getId, Function.identity()));

        // Validate each item
        for (SaveTopicMarkItemRequest item : items) {
            Enrollment enrollment = enrollmentMap.get(item.getEnrollmentId());
            if (enrollment == null) {
                throw new BadRequestException("Enrollment " + item.getEnrollmentId() + " does not belong to class " + classId);
            }
            if (NON_EDITABLE_STATUSES.contains(enrollment.getStatus())) {
                throw new BadRequestException("Enrollment " + item.getEnrollmentId()
                        + " is not editable with status " + enrollment.getStatus());
            }

            TopicAssessment ta = assessmentMap.get(item.getTopicAssessmentId());
            if (ta == null) {
                throw new BadRequestException("Assessment " + item.getTopicAssessmentId()
                        + " does not belong to topic " + topicId);
            }

            if (item.getSlotNo() == null || item.getSlotNo() < 1 || item.getSlotNo() > ta.getQuantity()) {
                throw new BadRequestException("SlotNo " + item.getSlotNo()
                        + " out of bounds [1, " + ta.getQuantity() + "] for assessment " + ta.getId());
            }

            if (item.getScore() != null) {
                if (item.getScore().compareTo(BigDecimal.ZERO) < 0 || item.getScore().compareTo(BigDecimal.TEN) > 0) {
                    throw new BadRequestException("Score " + item.getScore() + " must be between 0 and 10");
                }
            }
        }

        // Load existing marks once and perform map-based upsert / delete
        List<TraineeMark> existingMarks = traineeMarkRepository.findByClassIdAndTopicId(classId, topicId);
        record MarkKey(Long enrollmentId, Long topicAssessmentId, Integer slotNo) {}
        Map<MarkKey, TraineeMark> existingMap = existingMarks.stream()
                .collect(Collectors.toMap(
                        tm -> new MarkKey(tm.getEnrollment().getId(), tm.getTopicAssessment().getId(), tm.getSlotNo()),
                        Function.identity()
                ));

        List<TraineeMark> toSave = new ArrayList<>();
        List<TraineeMark> toDelete = new ArrayList<>();

        for (SaveTopicMarkItemRequest item : items) {
            MarkKey key = new MarkKey(item.getEnrollmentId(), item.getTopicAssessmentId(), item.getSlotNo());
            TraineeMark existing = existingMap.get(key);

            if (item.getScore() == null) {
                if (existing != null) {
                    toDelete.add(existing);
                }
            } else {
                BigDecimal roundedScore = item.getScore().setScale(2, RoundingMode.HALF_UP);
                if (existing != null) {
                    existing.setScore(roundedScore);
                    toSave.add(existing);
                } else {
                    TraineeMark newMark = TraineeMark.builder()
                            .enrollment(enrollmentMap.get(item.getEnrollmentId()))
                            .topicAssessment(assessmentMap.get(item.getTopicAssessmentId()))
                            .slotNo(item.getSlotNo())
                            .score(roundedScore)
                            .build();
                    toSave.add(newMark);
                }
            }
        }

        if (!toDelete.isEmpty()) {
            traineeMarkRepository.deleteAll(toDelete);
        }
        if (!toSave.isEmpty()) {
            traineeMarkRepository.saveAll(toSave);
        }
        if (eventPublisher != null && (!toSave.isEmpty() || !toDelete.isEmpty())) {
            eventPublisher.publishMarksLocked(classId, topicId, "MARKS_UPDATED");
        }

        return getMarks(classId, topicId);
    }

    private String fullName(Enrollment enrollment) {
        return enrollment.getTraineeName() != null ? enrollment.getTraineeName() : enrollment.getTraineeAccount();
    }

    private static String slotKey(String typeCode, int slotIndex) {
        return typeCode + "_" + slotIndex;
    }
}
