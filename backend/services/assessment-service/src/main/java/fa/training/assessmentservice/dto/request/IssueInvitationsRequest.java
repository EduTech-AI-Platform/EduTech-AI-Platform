package fa.training.assessmentservice.dto.request;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public record IssueInvitationsRequest(@NotEmpty @Size(max = 200) List<@NotNull UUID> memberIds) {
}
