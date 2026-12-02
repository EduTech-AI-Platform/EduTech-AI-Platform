package fa.training.courseservice.course_manager.dtos.requests;

import jakarta.validation.constraints.Size;
import lombok.*;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TopicOutlinePreviewRequest {

    @Size(max = 1000, message = "Special request must be at most 1000 characters")
    private String specialRequest;

    private Integer targetTotalMinutes;
}

