package fa.training.assessmentservice.service;

import fa.training.assessmentservice.dto.request.JoinInviteLinkRequest;
import fa.training.assessmentservice.dto.response.GuestEnterResponse;
import fa.training.assessmentservice.dto.response.InviteLinkPreviewResponse;

public interface InviteLinkJoinService {

    InviteLinkPreviewResponse preview(String token);

    GuestEnterResponse join(JoinInviteLinkRequest request);
}
