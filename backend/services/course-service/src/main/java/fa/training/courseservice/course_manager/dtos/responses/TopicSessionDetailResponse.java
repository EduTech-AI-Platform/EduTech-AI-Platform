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
public class TopicSessionDetailResponse {
    Long id;
    Long chapterId;
    String chapterName;
    Long topicId;
    String topicName;
    Integer sessionNo;
    Integer orderNo;
    String content;
    String note;
    Boolean isActive;
    LocalDateTime createdAt;
    LocalDateTime updatedAt;
    Long createdBy;
    Long updatedBy;
}
