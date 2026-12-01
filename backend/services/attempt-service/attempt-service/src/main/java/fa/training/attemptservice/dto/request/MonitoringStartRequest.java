package fa.training.attemptservice.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.OffsetDateTime;

@Getter
@Setter
@NoArgsConstructor
public class MonitoringStartRequest {

    @NotNull(message = "noticeDisplayedAt is required")
    private OffsetDateTime noticeDisplayedAt;
}
