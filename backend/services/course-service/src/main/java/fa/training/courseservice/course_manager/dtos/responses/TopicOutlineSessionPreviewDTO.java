package fa.training.courseservice.course_manager.dtos.responses;

import lombok.*;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TopicOutlineSessionPreviewDTO {
    private String content;
    private String note;
    @Builder.Default
    private List<TopicOutlineActivityPreviewDTO> activities = new ArrayList<>();
}

