package fa.training.courseservice.course_manager.dtos.responses;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TopicChapterTreeResponse {
    Long id;
    Long topicId;
    String topicName;
    Integer orderNo;
    String name;
    Boolean isActive;

    @Builder.Default
    List<TopicSessionSummaryResponse> sessions = new ArrayList<>();
}
