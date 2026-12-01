package org.example.gradingservice.service.impl;

import lombok.RequiredArgsConstructor;
import org.example.gradingservice.domain.AttemptGrade;
import org.example.gradingservice.domain.AttemptGradeItem;
import org.example.gradingservice.domain.AttemptManualGrade;
import org.example.gradingservice.dto.AttemptGradeResult;
import org.example.gradingservice.dto.SaveManualGradeCommand;
import org.example.gradingservice.enums.GradeItemStatus;
import org.example.gradingservice.exception.BusinessValidationException;
import org.example.gradingservice.exception.GradeConflictException;
import org.example.gradingservice.exception.ResourceNotFoundException;
import org.example.gradingservice.repository.AttemptGradeRepository;
import org.example.gradingservice.repository.AttemptManualGradeRepository;
import org.example.gradingservice.service.AutoGradingService;
import org.example.gradingservice.service.ManualGradingService;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class ManualGradingServiceImpl implements ManualGradingService {
    private static final int MAX_COMMENT_CHARS = 2_000;
    private static final int MAX_REASON_CHARS = 500;
    private static final int MAX_GRADER_NAME_CHARS = 150;
    private static final String STALE = "This question was graded by someone else in the meantime. "
            + "Reload the attempt and try again";

    private final AttemptGradeRepository grades;
    private final AttemptManualGradeRepository manualGrades;
    private final AutoGradingService grading;
    private final Clock clock;

    @Override
    @Transactional
    public AttemptGradeResult save(SaveManualGradeCommand command) {
        AttemptGrade grade = grades.findWithItemsByAttemptId(command.attemptId())
                .orElseThrow(() -> new ResourceNotFoundException("Attempt grade", "attemptId", command.attemptId()));
        AttemptGradeItem item = grade.getItems().stream()
                .filter(found -> found.getAssessmentQuestionId().equals(command.assessmentQuestionId()))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Question", "assessmentQuestionId",
                        command.assessmentQuestionId()));
        int current = manualGrades.findTopByItem_IdOrderByVersionDesc(item.getId())
                .map(AttemptManualGrade::getVersion).orElse(0);
        if (command.expectedVersion() != current) {
            throw new GradeConflictException(STALE);
        }
        validate(command, item, current);

        AttemptManualGrade row = new AttemptManualGrade();
        row.setItem(item);
        row.setVersion(current + 1);
        row.setScore(command.score());
        row.setComment(blankToNull(command.comment()));
        row.setReason(blankToNull(command.reason()));
        row.setGraderUserId(command.graderUserId());
        row.setGraderName(command.graderName().strip());
        row.setGradedAt(clock.instant());
        try {
            manualGrades.saveAndFlush(row);
        } catch (DataIntegrityViolationException concurrentGrade) {
            throw new GradeConflictException(STALE);
        }
        return grading.get(command.attemptId());
    }

    private void validate(SaveManualGradeCommand command, AttemptGradeItem item, int current) {
        Map<String, List<String>> errors = new LinkedHashMap<>();
        if (item.getStatus() != GradeItemStatus.PENDING_MANUAL) {
            add(errors, "assessment_question_id", "Only a question waiting for manual grading can be graded");
        }
        if (command.score() == null || command.score().signum() < 0 || command.score().compareTo(item.getPoints()) > 0) {
            add(errors, "score", "The score must be between 0 and " + item.getPoints().toPlainString());
        }
        if (command.graderUserId() == null) {
            add(errors, "grader_user_id", "The grader is required");
        }
        if (command.graderName() == null || command.graderName().isBlank()
                || command.graderName().strip().length() > MAX_GRADER_NAME_CHARS) {
            add(errors, "grader_name", "The grader name is required and at most " + MAX_GRADER_NAME_CHARS + " characters");
        }
        if (command.comment() != null && command.comment().length() > MAX_COMMENT_CHARS) {
            add(errors, "comment", "At most " + MAX_COMMENT_CHARS + " characters are allowed");
        }
        if (command.reason() != null && command.reason().length() > MAX_REASON_CHARS) {
            add(errors, "reason", "At most " + MAX_REASON_CHARS + " characters are allowed");
        }
        if (current > 0 && (command.reason() == null || command.reason().isBlank())) {
            add(errors, "reason", "A reason is required when a grade is changed");
        }
        if (!errors.isEmpty()) {
            throw new BusinessValidationException(errors);
        }
    }

    private static String blankToNull(String text) {
        return text == null || text.isBlank() ? null : text.strip();
    }

    private static void add(Map<String, List<String>> errors, String field, String message) {
        errors.computeIfAbsent(field, key -> new ArrayList<>()).add(message);
    }
}
