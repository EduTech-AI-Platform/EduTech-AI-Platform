package fa.training.assessmentservice.service;

import fa.training.assessmentservice.dto.request.CreateInviteLinkRequest;
import fa.training.assessmentservice.dto.response.CandidateMemberResponse;
import fa.training.assessmentservice.dto.response.InviteLinkResponse;
import fa.training.assessmentservice.security.CurrentActor;

import java.util.List;
import java.util.UUID;

public interface InviteLinkService {

    InviteLinkResponse create(CurrentActor actor, UUID assessmentId, CreateInviteLinkRequest request);

    List<InviteLinkResponse> list(CurrentActor actor, UUID assessmentId);

    InviteLinkResponse get(CurrentActor actor, UUID assessmentId, UUID id);

    InviteLinkResponse revoke(CurrentActor actor, UUID assessmentId, UUID id);

    List<CandidateMemberResponse> participants(CurrentActor actor, UUID assessmentId, UUID id);
}
