package fa.training.attemptservice.dto.request;

import com.fasterxml.jackson.databind.JsonNode;
import fa.training.attemptservice.enums.ActivityEventType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.OffsetDateTime;

@Getter
@Setter
@NoArgsConstructor
public class ActivityEventRequest {

    @NotBlank(message = "eventKey is required")
    @Size(max = 200, message = "eventKey must be at most 200 characters")
    private String eventKey;

    @NotNull(message = "eventType is required")
    private ActivityEventType eventType;

    private Long questionId;

    @NotNull(message = "occurredAt is required")
    private OffsetDateTime occurredAt;

    private JsonNode payload;

    @NotNull(message = "dataReliable is required")
    private Boolean dataReliable;

    @Size(max = 2000, message = "dataLimitationReason must be at most 2000 characters")
    private String dataLimitationReason;
}
