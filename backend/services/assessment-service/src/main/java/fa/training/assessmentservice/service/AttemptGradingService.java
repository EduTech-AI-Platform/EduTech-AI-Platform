package fa.training.assessmentservice.service;

import fa.training.assessmentservice.dto.request.ManualGradeRequest;
import fa.training.assessmentservice.dto.response.AttemptGradingView;
import fa.training.assessmentservice.security.CurrentActor;

import java.util.UUID;

public interface AttemptGradingService {

    AttemptGradingView view(CurrentActor actor, UUID assessmentId, UUID attemptId);

    AttemptGradingView saveGrade(CurrentActor actor, UUID assessmentId, UUID attemptId, UUID questionId,
                                 ManualGradeRequest request);
}
