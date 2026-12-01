package org.example.gradingservice.service;

import org.example.gradingservice.dto.AttemptGradeResult;
import org.example.gradingservice.dto.AttemptGradeSummary;
import org.example.gradingservice.dto.GradeAttemptCommand;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface AutoGradingService {
    AttemptGradeResult grade(GradeAttemptCommand command);

    AttemptGradeResult get(UUID attemptId);

    List<AttemptGradeSummary> listByAssessment(UUID assessmentId, Collection<UUID> attemptIds);
}
