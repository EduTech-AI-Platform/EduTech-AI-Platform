package fa.training.assessmentservice.controller;

import fa.training.assessmentservice.dto.request.IssueInvitationsRequest;
import fa.training.assessmentservice.dto.request.SendInvitationsRequest;
import fa.training.assessmentservice.dto.response.IssueInvitationsResponse;
import fa.training.assessmentservice.dto.response.SendInvitationsResponse;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.service.CandidateInvitationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/candidate-groups/{groupId}/invitations")
public class CandidateInvitationController {

    private final CandidateInvitationService service;

    @PostMapping
    public ResponseEntity<IssueInvitationsResponse> issue(@AuthenticationPrincipal CurrentActor actor,
                                                          @PathVariable UUID groupId,
                                                          @Valid @RequestBody IssueInvitationsRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.issue(actor, groupId, request));
    }

    @PostMapping("/send")
    public ResponseEntity<SendInvitationsResponse> send(@AuthenticationPrincipal CurrentActor actor,
                                                        @PathVariable UUID groupId,
                                                        @Valid @RequestBody SendInvitationsRequest request) {
        return ResponseEntity.accepted().body(service.requestEmails(actor, groupId, request));
    }

    @PostMapping("/{memberId}/revoke")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revoke(@AuthenticationPrincipal CurrentActor actor, @PathVariable UUID groupId,
                       @PathVariable UUID memberId) {
        service.revoke(actor, groupId, memberId);
    }
}
