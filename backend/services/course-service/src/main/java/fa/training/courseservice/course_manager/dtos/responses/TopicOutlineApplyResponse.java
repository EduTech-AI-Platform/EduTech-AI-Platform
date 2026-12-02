package fa.training.courseservice.course_manager.dtos.responses;

import lombok.*;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TopicOutlineApplyResponse {

    private Long topicId;
    private int createdChapterCount;
    private int createdSessionCount;
    private int createdActivityCount;

    @Builder.Default
    private List<TopicChapterTreeResponse> chapters = new ArrayList<>();
}

