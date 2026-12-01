package fa.training.assessmentservice.service;

import fa.training.assessmentservice.dto.request.AddCandidatesRequest;
import fa.training.assessmentservice.dto.request.CreateCandidateGroupRequest;
import fa.training.assessmentservice.dto.response.AddCandidatesResponse;
import fa.training.assessmentservice.dto.response.CandidateGroupResponse;
import fa.training.assessmentservice.dto.response.CandidateMemberResponse;
import fa.training.assessmentservice.security.CurrentActor;

import java.util.List;
import java.util.UUID;

public interface CandidateGroupService {

    CandidateGroupResponse create(CurrentActor actor, CreateCandidateGroupRequest request);

    List<CandidateGroupResponse> list(CurrentActor actor);

    CandidateGroupResponse get(CurrentActor actor, UUID id);

    AddCandidatesResponse addMembers(CurrentActor actor, UUID groupId, AddCandidatesRequest request);

    List<CandidateMemberResponse> listMembers(CurrentActor actor, UUID groupId);

    void removeMember(CurrentActor actor, UUID groupId, UUID memberId);
}
