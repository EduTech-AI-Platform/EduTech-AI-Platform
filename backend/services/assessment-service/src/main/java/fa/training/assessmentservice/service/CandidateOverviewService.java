package fa.training.assessmentservice.service;

import fa.training.assessmentservice.dto.response.CandidateAssessmentOverview;
import fa.training.assessmentservice.security.CurrentActor;

import java.util.List;

public interface CandidateOverviewService {

    List<CandidateAssessmentOverview> assessments(CurrentActor actor);
}
