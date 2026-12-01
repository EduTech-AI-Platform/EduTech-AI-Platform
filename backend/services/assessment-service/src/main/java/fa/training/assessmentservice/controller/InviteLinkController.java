package fa.training.assessmentservice.controller;

import fa.training.assessmentservice.dto.request.CreateInviteLinkRequest;
import fa.training.assessmentservice.dto.response.InviteLinkResponse;
import fa.training.assessmentservice.dto.response.CandidateMemberResponse;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.service.InviteLinkService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/assessment/{assessmentId}/invite-links")
public class InviteLinkController {

    private final InviteLinkService service;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public InviteLinkResponse create(@AuthenticationPrincipal CurrentActor actor, @PathVariable UUID assessmentId,
                                     @Valid @RequestBody CreateInviteLinkRequest request) {
        return service.create(actor, assessmentId, request);
    }

    @GetMapping
    public List<InviteLinkResponse> list(@AuthenticationPrincipal CurrentActor actor,
                                         @PathVariable UUID assessmentId) {
        return service.list(actor, assessmentId);
    }

    @GetMapping("/{id}")
    public InviteLinkResponse get(@AuthenticationPrincipal CurrentActor actor, @PathVariable UUID assessmentId,
                                  @PathVariable UUID id) {
        return service.get(actor, assessmentId, id);
    }

    @PostMapping("/{id}/revoke")
    public InviteLinkResponse revoke(@AuthenticationPrincipal CurrentActor actor, @PathVariable UUID assessmentId,
                                     @PathVariable UUID id) {
        return service.revoke(actor, assessmentId, id);
    }

    @GetMapping("/{id}/participants")
    public List<CandidateMemberResponse> participants(@AuthenticationPrincipal CurrentActor actor,
                                                      @PathVariable UUID assessmentId, @PathVariable UUID id) {
        return service.participants(actor, assessmentId, id);
    }
}
