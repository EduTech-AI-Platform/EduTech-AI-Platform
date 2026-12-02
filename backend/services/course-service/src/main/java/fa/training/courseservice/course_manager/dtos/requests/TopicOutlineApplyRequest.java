package fa.training.courseservice.course_manager.dtos.requests;

import fa.training.courseservice.course_manager.dtos.responses.TopicOutlineChapterPreviewDTO;
import jakarta.validation.constraints.NotEmpty;
import lombok.*;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TopicOutlineApplyRequest {

    @NotEmpty(message = "Outline must contain at least one chapter")
    @Builder.Default
    private List<TopicOutlineChapterPreviewDTO> chapters = new ArrayList<>();
}

