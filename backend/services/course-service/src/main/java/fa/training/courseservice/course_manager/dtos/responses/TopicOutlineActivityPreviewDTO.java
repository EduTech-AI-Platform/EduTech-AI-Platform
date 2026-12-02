package fa.training.courseservice.course_manager.dtos.responses;

import lombok.*;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TopicOutlineActivityPreviewDTO {
    private String content;
    private String learningObjectives;
    private String deliveryTypeCode;
    private String trainingFormatCode;
    private Integer durationMinutes;
    private String materialsNote;
}

