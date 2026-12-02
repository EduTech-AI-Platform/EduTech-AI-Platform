package fa.training.courseservice.course_manager.dtos.requests;

import fa.training.courseservice.base.crud.dto.BaseDTO;
import fa.training.courseservice.base.crud.dto.OnCreate;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TopicChapterRequest extends BaseDTO {

    @NotNull(groups = OnCreate.class, message = "Topic ID is required")
    Long topicId;

    @NotNull(groups = OnCreate.class, message = "Order number is required")
    @Min(value = 1, message = "Order number must be at least 1")
    Integer orderNo;

    @NotBlank(groups = OnCreate.class, message = "Chapter name is required")
    @Size(max = 255, message = "Chapter name must not exceed 255 characters")
    String name;
}
