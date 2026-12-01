package fa.training.assessmentservice.service;

import fa.training.assessmentservice.domain.CandidateGroupMember;
import fa.training.assessmentservice.dto.response.GuestEnterResponse;

public interface GuestEntryService {

    GuestEnterResponse enter(String token);

    GuestEnterResponse open(CandidateGroupMember member);
}
