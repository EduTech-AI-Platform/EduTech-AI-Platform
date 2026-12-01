package fa.training.assessmentservice.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record JoinInviteLinkRequest(
        @NotBlank @Size(max = 200) String token,
        @NotBlank @Size(max = 150) String fullName,
        @NotBlank @Size(max = 254)
        @Pattern(regexp = "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$", message = "must be a valid email address")
        String email
) {

    public JoinInviteLinkRequest {
        token = token == null ? null : token.strip();
        fullName = fullName == null ? null : fullName.strip();
        email = email == null ? null : email.strip();
    }
}
