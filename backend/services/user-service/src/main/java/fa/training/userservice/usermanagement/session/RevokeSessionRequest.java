package fa.training.userservice.usermanagement.session;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
public record RevokeSessionRequest(@NotBlank @Size(max = 500) String reason) {}
