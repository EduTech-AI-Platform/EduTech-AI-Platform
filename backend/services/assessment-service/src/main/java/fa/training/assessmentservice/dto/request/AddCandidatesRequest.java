package fa.training.assessmentservice.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public record AddCandidatesRequest(
        @NotEmpty @Size(max = 200) List<@Valid Row> candidates) {

    public record Row(
            @NotBlank @Size(max = 254)
            @Pattern(regexp = "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$", message = "must be a valid email address")
            String email,
            @NotBlank @Size(max = 150) String fullName) {
    }
}
