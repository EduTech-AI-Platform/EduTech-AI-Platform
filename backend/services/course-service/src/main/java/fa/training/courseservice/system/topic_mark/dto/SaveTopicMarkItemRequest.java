package fa.training.courseservice.system.topic_mark.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "Item for batch mark update (null score indicates deletion)")
public class SaveTopicMarkItemRequest {

    @NotNull(message = "enrollmentId is required")
    @Schema(description = "Enrollment ID of the trainee in the class")
    private Long enrollmentId;

    @NotNull(message = "topicAssessmentId is required")
    @Schema(description = "Topic assessment component ID")
    private Long topicAssessmentId;

    @NotNull(message = "slotNo is required")
    @Schema(description = "1-based slot index (1..quantity)")
    private Integer slotNo;

    @DecimalMin(value = "0.0", message = "Score must be >= 0")
    @DecimalMax(value = "10.0", message = "Score must be <= 10")
    @Schema(description = "Score (0-10, scale 2). Null to delete/clear score.", nullable = true)
    private BigDecimal score;
}

