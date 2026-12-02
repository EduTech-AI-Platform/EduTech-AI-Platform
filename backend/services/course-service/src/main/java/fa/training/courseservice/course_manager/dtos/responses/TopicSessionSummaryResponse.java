package fa.training.courseservice.course_manager.dtos.responses;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TopicSessionSummaryResponse {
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

    @Builder.Default
    List<TopicActivitySummaryResponse> activities = new ArrayList<>();
}