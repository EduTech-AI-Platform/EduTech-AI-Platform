package fa.training.assessmentservice.dto;

import java.util.List;

public record MyAttemptsDTO(int maxAttempts, int used, int remaining,
                            List<AttemptSummaryDTO> attempts) {
}
