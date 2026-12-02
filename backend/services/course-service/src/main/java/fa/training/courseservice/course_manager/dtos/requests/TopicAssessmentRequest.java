package fa.training.courseservice.course_manager.dtos.requests;

import fa.training.courseservice.base.crud.dto.BaseDTO;
import fa.training.courseservice.base.crud.dto.OnCreate;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TopicAssessmentRequest extends BaseDTO {

    @NotNull(groups = OnCreate.class, message = "Topic ID is required")
    Long topicId;

    @NotNull(groups = OnCreate.class, message = "Assessment type ID is required")
    Long assessmentTypeId;

    @NotNull(groups = OnCreate.class, message = "Quantity is required")
    @Min(value = 1, message = "Quantity must be at least 1")
    Integer quantity;

    @NotNull(groups = OnCreate.class, message = "Weight percent is required")
    @DecimalMin(value = "0.01", message = "Weight percent must be greater than 0")
    @DecimalMax(value = "100.00", message = "Weight percent must not exceed 100")
    BigDecimal weightPercent;

    String note;

    @NotNull(groups = OnCreate.class, message = "Order number is required")
    @Min(value = 1, message = "Order number must be at least 1")
    Integer orderNo;
}
