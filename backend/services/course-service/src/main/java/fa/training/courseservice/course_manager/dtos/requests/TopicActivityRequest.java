package fa.training.courseservice.course_manager.dtos.requests;

import fa.training.courseservice.base.crud.dto.BaseDTO;
import fa.training.courseservice.base.crud.dto.OnCreate;
import fa.training.courseservice.base.crud.dto.OnUpdate;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import lombok.*;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
@JsonIgnoreProperties(value = {"id"}, allowGetters = true)
public class TopicActivityRequest extends BaseDTO {

    @NotNull(groups = OnCreate.class, message = "Session ID is required")
    @Positive(message = "Session ID must be greater than 0")
    Long sessionId;

    @Positive(message = "Order number must be greater than 0")
    Integer orderNo;

    @NotBlank(groups = OnCreate.class, message = "Content is required")
    @Pattern(regexp = "(?s).*\\S.*", groups = OnUpdate.class, message = "Content must not be blank")
    String content;

    String learningObjectives;

    @NotNull(groups = OnCreate.class, message = "Delivery type ID is required")
    @Positive(message = "Delivery type ID must be greater than 0")
    Long deliveryTypeId;

    @NotNull(groups = OnCreate.class, message = "Training format ID is required")
    @Positive(message = "Training format ID must be greater than 0")
    Long trainingFormatId;

    @NotNull(groups = OnCreate.class, message = "Duration is required")
    @Positive(message = "Duration must be greater than 0")
    Integer durationMinutes;

    String materialsNote;
}
