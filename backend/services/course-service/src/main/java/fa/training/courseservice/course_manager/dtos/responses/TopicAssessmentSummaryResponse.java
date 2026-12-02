package fa.training.courseservice.course_manager.dtos.responses;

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
public class TopicAssessmentSummaryResponse {
    Long id;

    Long topicId;
    String topicCode;
    String topicVersion;
    String topicName;

    Long assessmentTypeId;
    String assessmentTypeCode;
    String assessmentTypeName;

    Integer quantity;
    BigDecimal weightPercent;
    String note;
    Integer orderNo;
    Boolean isActive;

    LocalDateTime createdAt;
    LocalDateTime updatedAt;
    Long createdBy;
    Long updatedBy;
}
