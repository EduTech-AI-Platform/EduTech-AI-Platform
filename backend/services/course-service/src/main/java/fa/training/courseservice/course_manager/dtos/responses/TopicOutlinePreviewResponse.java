package fa.training.courseservice.course_manager.dtos.responses;

import lombok.*;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TopicOutlinePreviewResponse {

    private Long topicId;
    private String topicCode;
    private String topicName;
    private int totalDurationMinutes;
    private int chapterCount;
    private int sessionCount;
    private int activityCount;

    @Builder.Default
    private List<TopicOutlineChapterPreviewDTO> chapters = new ArrayList<>();

    @Builder.Default
    private List<String> warnings = new ArrayList<>();
}

