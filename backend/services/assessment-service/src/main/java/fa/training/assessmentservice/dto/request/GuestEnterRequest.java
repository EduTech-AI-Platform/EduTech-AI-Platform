package fa.training.assessmentservice.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record GuestEnterRequest(@NotBlank @Size(max = 200) String token) {
}
