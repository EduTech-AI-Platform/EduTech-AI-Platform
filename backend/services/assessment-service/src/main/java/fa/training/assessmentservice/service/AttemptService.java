package fa.training.assessmentservice.service;

import fa.training.assessmentservice.dto.AttemptDTO;
import fa.training.assessmentservice.dto.AttemptInfoDTO;
import fa.training.assessmentservice.dto.MyAttemptsDTO;
import fa.training.assessmentservice.dto.StartedAttempt;
import fa.training.assessmentservice.dto.request.SaveAnswersRequest;
import fa.training.assessmentservice.dto.response.SaveAnswersResponse;
import fa.training.assessmentservice.security.CurrentActor;

import java.util.UUID;

public interface AttemptService {

    StartedAttempt start(CurrentActor actor, UUID assessmentId);

    AttemptDTO get(CurrentActor actor, UUID attemptId);

    SaveAnswersResponse saveAnswers(CurrentActor actor, UUID attemptId, SaveAnswersRequest request);

    AttemptDTO submit(CurrentActor actor, UUID attemptId, SaveAnswersRequest finalAnswers);

    MyAttemptsDTO mine(CurrentActor actor, UUID assessmentId);

    AttemptInfoDTO info(UUID attemptId);

    int finalizeExpired();
}
