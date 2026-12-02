package fa.training.courseservice.course_manager.dtos.responses;

import fa.training.courseservice.course_manager.enums.TopicStatus;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TopicDetailResponse {
    Long id;
    String code;
    String version;
    String name;

    Long technicalGroupId;
    String technicalGroupCode;
    String technicalGroupName;

    TopicStatus status;

    Long sourceTopicId;
    String sourceTopicCode;
    String sourceTopicVersion;

    String trainingAudience;
    String courseObjectives;
    String topicOutline;
    String textbook;
    String referenceMaterials;
    String technicalRequirements;

    BigDecimal passingScore;
    String passCriteriaNote;
    Integer maxRetakeCount;
    BigDecimal retakeScoreCap;

    String traineePrinciples;
    String trainerPrinciples;
    String trainingPrinciples;
    String markingPrinciples;
    String waiverCriteria;
    String otherPrinciples;

    Boolean isActive;
    LocalDateTime createdAt;
    LocalDateTime updatedAt;
    Long createdBy;
    Long updatedBy;
}
