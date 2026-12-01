package fa.training.assessmentservice.dto.response;

import fa.training.assessmentservice.domain.CandidateGroupMember;
import fa.training.assessmentservice.enums.AttemptStatus;
import fa.training.assessmentservice.enums.AttemptSubmitReason;
import fa.training.assessmentservice.enums.InvitationEmailStatus;
import fa.training.assessmentservice.enums.InvitationStatus;
import fa.training.assessmentservice.enums.ScoreStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record CandidateMemberResponse(UUID id, String email, String fullName, InvitationStatus invitationStatus,
                                      Instant invitedAt, Instant invitationExpiresAt,
                                      InvitationEmailStatus emailStatus, Instant emailedAt, String emailError,
                                      int attemptsUsed, AttemptStatus attemptStatus,
                                      AttemptSubmitReason attemptSubmitReason, Instant lastSubmittedAt,
                                      ScoreStatus scoreStatus, BigDecimal autoScore, BigDecimal manualScore,
                                      BigDecimal maxScore, int pendingManualCount, UUID finishedAttemptId) {
    public static CandidateMemberResponse from(CandidateGroupMember member, CandidateAttemptSummary attempts,
                                               CandidateScore score) {
        return new CandidateMemberResponse(member.getId(), member.getEmail(), member.getFullName(),
                member.getInvitationStatus(), member.getInvitedAt(), member.getInvitationExpiresAt(),
                member.getInvitationEmailStatus(), member.getInvitationEmailAt(), member.getInvitationEmailError(),
                attempts.used(), attempts.latestStatus(), attempts.latestSubmitReason(), attempts.lastSubmittedAt(),
                score.status(), score.autoScore(), score.manualScore(), score.maxScore(), score.pendingManualCount(), score.attemptId());
    }
}
