package fa.training.courseservice.course_manager.dtos.responses;

import lombok.*;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TopicOutlineChapterPreviewDTO {
    private String name;
    @Builder.Default
    private List<TopicOutlineSessionPreviewDTO> sessions = new ArrayList<>();
}

