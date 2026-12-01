package org.example.gradingservice.service;

import org.example.gradingservice.dto.AttemptGradeResult;
import org.example.gradingservice.dto.SaveManualGradeCommand;

public interface ManualGradingService {
    AttemptGradeResult save(SaveManualGradeCommand command);
}
