package fa.training.courseservice.course_manager.dtos.responses;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.LocalDateTime;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TopicActivityDetailResponse {
    Long id;
    Long sessionId;
    Integer orderNo;
    String content;
    String learningObjectives;

    Long deliveryTypeId;
    String deliveryTypeCode;
    String deliveryTypeName;

    Long trainingFormatId;
    String trainingFormatCode;
    String trainingFormatName;

    Integer durationMinutes;
    String materialsNote;

    Boolean isActive;
    LocalDateTime createdAt;
    LocalDateTime updatedAt;
    Long createdBy;
    Long updatedBy;
}
