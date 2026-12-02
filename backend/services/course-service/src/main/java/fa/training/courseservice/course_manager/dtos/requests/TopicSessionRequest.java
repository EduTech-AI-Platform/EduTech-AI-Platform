package fa.training.courseservice.course_manager.dtos.requests;

import fa.training.courseservice.base.crud.dto.BaseDTO;
import fa.training.courseservice.base.crud.dto.OnCreate;
import jakarta.validation.constraints.Min;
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
public class TopicSessionRequest extends BaseDTO {

    @NotNull(groups = OnCreate.class, message = "Chapter ID is required")
    Long chapterId;

    @Min(value = 1, message = "Session number must be at least 1")
    Integer sessionNo;

    Integer orderNo;

    @Size(max = 255, message = "Content must not exceed 255 characters")
    String content;

    @Size(max = 1000, message = "Note must not exceed 1000 characters")
    String note;
}
