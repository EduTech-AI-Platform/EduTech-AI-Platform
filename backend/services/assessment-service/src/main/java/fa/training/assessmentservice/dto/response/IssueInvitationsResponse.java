package fa.training.assessmentservice.dto.response;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record IssueInvitationsResponse(List<Issued> invitations) {

    public record Issued(UUID memberId, String fullName, String email, String link, Instant expiresAt) {
    }
}
