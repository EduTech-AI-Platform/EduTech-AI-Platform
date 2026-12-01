package fa.training.assessmentservice.controller;

import fa.training.assessmentservice.dto.request.AddCandidatesRequest;
import fa.training.assessmentservice.dto.request.CreateCandidateGroupRequest;
import fa.training.assessmentservice.dto.response.AddCandidatesResponse;
import fa.training.assessmentservice.dto.response.CandidateGroupResponse;
import fa.training.assessmentservice.dto.response.CandidateMemberResponse;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.service.CandidateGroupService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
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
@RequestMapping("/api/v1/candidate-groups")
public class CandidateGroupController {

    private final CandidateGroupService service;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CandidateGroupResponse create(@AuthenticationPrincipal CurrentActor actor,
                                         @Valid @RequestBody CreateCandidateGroupRequest request) {
        return service.create(actor, request);
    }

    @GetMapping
    public List<CandidateGroupResponse> list(@AuthenticationPrincipal CurrentActor actor) {
        return service.list(actor);
    }

    @GetMapping("/{id}")
    public CandidateGroupResponse get(@AuthenticationPrincipal CurrentActor actor, @PathVariable UUID id) {
        return service.get(actor, id);
    }

    @PostMapping("/{id}/members")
    public AddCandidatesResponse addMembers(@AuthenticationPrincipal CurrentActor actor, @PathVariable UUID id,
                                            @Valid @RequestBody AddCandidatesRequest request) {
        return service.addMembers(actor, id, request);
    }

    @GetMapping("/{id}/members")
    public List<CandidateMemberResponse> members(@AuthenticationPrincipal CurrentActor actor, @PathVariable UUID id) {
        return service.listMembers(actor, id);
    }

    @DeleteMapping("/{id}/members/{memberId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMember(@AuthenticationPrincipal CurrentActor actor, @PathVariable UUID id,
                             @PathVariable UUID memberId) {
        service.removeMember(actor, id, memberId);
    }
}
