package fa.training.assessmentservice.service;

import fa.training.assessmentservice.dto.request.IssueInvitationsRequest;
import fa.training.assessmentservice.dto.request.SendInvitationsRequest;
import fa.training.assessmentservice.dto.response.IssueInvitationsResponse;
import fa.training.assessmentservice.dto.response.SendInvitationsResponse;
import fa.training.assessmentservice.security.CurrentActor;

import java.util.UUID;

public interface CandidateInvitationService {

    IssueInvitationsResponse issue(CurrentActor actor, UUID groupId, IssueInvitationsRequest request);

    SendInvitationsResponse requestEmails(CurrentActor actor, UUID groupId, SendInvitationsRequest request);

    void revoke(CurrentActor actor, UUID groupId, UUID memberId);
}
