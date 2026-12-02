package fa.training.courseservice.course_manager.services.outline_ai;

import fa.training.courseservice.course_manager.dtos.responses.TopicOutlineChapterPreviewDTO;
import lombok.*;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OutlineNormalizationResult {
    @Builder.Default
    private List<TopicOutlineChapterPreviewDTO> chapters = new ArrayList<>();
    @Builder.Default
    private List<String> warnings = new ArrayList<>();
    private int totalDurationMinutes;
    private int chapterCount;
    private int sessionCount;
    private int activityCount;
}

