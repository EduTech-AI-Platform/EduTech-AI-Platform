package org.example.gradingservice.service.impl;

import lombok.RequiredArgsConstructor;
import org.example.gradingservice.domain.AttemptGrade;
import org.example.gradingservice.domain.AttemptGradeItem;
import org.example.gradingservice.domain.AttemptManualGrade;
import org.example.gradingservice.dto.AttemptGradeResult;
import org.example.gradingservice.dto.AttemptGradeSummary;
import org.example.gradingservice.dto.GradeAttemptCommand;
import org.example.gradingservice.dto.GradeAttemptCommand.Question;
import org.example.gradingservice.enums.GradeItemStatus;
import org.example.gradingservice.enums.GradeStatus;
import org.example.gradingservice.exception.BusinessValidationException;
import org.example.gradingservice.exception.GradeConflictException;
import org.example.gradingservice.exception.ResourceNotFoundException;
import org.example.gradingservice.helper.GradingFormula;
import org.example.gradingservice.repository.AttemptGradeRepository;
import org.example.gradingservice.repository.AttemptManualGradeRepository;
import org.example.gradingservice.repository.ManualGradeTotals;
import org.example.gradingservice.service.AutoGradingService;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Clock;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AutoGradingServiceImpl implements AutoGradingService {
    private static final int MAX_OPTIONS_PER_QUESTION = 100;
    private static final int MAX_TEXT_ANSWER_CHARS = 100_000;
    private static final int MAX_CORRECT_TEXT_CHARS = 2_000;
    private static final BigDecimal ZERO = new BigDecimal("0.00");

    private final AttemptGradeRepository grades;
    private final AttemptManualGradeRepository manualGrades;
    private final GradingFormula formula;
    private final Clock clock;
    private final TransactionTemplate transaction;

    @Override
    public AttemptGradeResult grade(GradeAttemptCommand command) {
        validate(command);
        String fingerprint = command.fingerprint();
        try {
            return transaction.execute(status -> gradeOnce(command, fingerprint));
        } catch (DataIntegrityViolationException concurrentGrade) {
            return transaction.execute(status -> replay(existing(command.attemptId()), fingerprint));
        }
    }

    @Override
    @Transactional(readOnly = true)
    public AttemptGradeResult get(UUID attemptId) {
        return result(existing(attemptId), true);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AttemptGradeSummary> listByAssessment(UUID assessmentId, Collection<UUID> attemptIds) {
        List<AttemptGrade> found = attemptIds.isEmpty()
                ? grades.findByAssessmentIdOrderBySubmittedAtAscIdAsc(assessmentId)
                : grades.findByAssessmentIdAndAttemptIdInOrderBySubmittedAtAscIdAsc(assessmentId, attemptIds);
        Map<UUID, ManualGradeTotals> manual = found.stream().anyMatch(grade -> grade.getPendingManualCount() > 0)
                ? manualGrades.totalsByGradeIds(found.stream().map(AttemptGrade::getId).toList()).stream()
                .collect(Collectors.toMap(ManualGradeTotals::getGradeId, Function.identity()))
                : Map.of();
        return found.stream()
                .map(grade -> {
                    ManualGradeTotals totals = manual.get(grade.getId());
                    int graded = totals == null ? 0 : (int) totals.getGraded();
                    int pending = grade.getPendingManualCount() - graded;
                    return new AttemptGradeSummary(grade.getId(), grade.getAttemptId(), grade.getUserId(),
                            grade.getParticipantId(), statusOf(grade, pending), grade.getAutoScore(),
                            totals == null ? ZERO : totals.getTotal(), grade.getMaxScore(), pending,
                            grade.getSubmittedAt());
                })
                .toList();
    }

    private AttemptGradeResult gradeOnce(GradeAttemptCommand command, String fingerprint) {
        Optional<AttemptGrade> existing = grades.findWithItemsByAttemptId(command.attemptId());
        if (existing.isPresent()) {
            return replay(existing.get(), fingerprint);
        }
        AttemptGrade grade = compute(command, fingerprint);
        grades.saveAndFlush(grade);
        return result(grade, false);
    }

    private AttemptGradeResult replay(AttemptGrade existing, String fingerprint) {
        if (!existing.getRequestHash().equals(fingerprint)) {
            throw new GradeConflictException("Attempt " + existing.getAttemptId() + " was already graded from different data");
        }
        return result(existing, true);
    }

    private AttemptGrade existing(UUID attemptId) {
        return grades.findWithItemsByAttemptId(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("Attempt grade", "attemptId", attemptId));
    }

    private AttemptGrade compute(GradeAttemptCommand command, String fingerprint) {
        AttemptGrade grade = new AttemptGrade();
        grade.setAttemptId(command.attemptId());
        grade.setAssessmentId(command.assessmentId());
        grade.setUserId(command.userId());
        grade.setParticipantId(command.participantId());
        grade.setTenantId(command.tenantId());
        grade.setRequestHash(fingerprint);
        grade.setStatus(GradeStatus.DRAFT);
        grade.setFormulaVersion(formula.version());
        grade.setSubmittedAt(command.submittedAt());
        grade.setGradedAt(clock.instant());

        BigDecimal autoScore = ZERO;
        BigDecimal maxAutoScore = ZERO;
        BigDecimal maxScore = ZERO;
        int pendingManual = 0;
        int order = 0;
        for (Question question : command.questions()) {
            GradingFormula.Outcome outcome = formula.grade(question.kind(), question.points(),
                    question.correctOptionIds(), question.selectedOptionIds(), question.textAnswer(),
                    question.correctText());
            AttemptGradeItem item = new AttemptGradeItem();
            item.setAssessmentQuestionId(question.assessmentQuestionId());
            item.setOrderIndex(order++);
            item.setKind(question.kind());
            item.setRevisionNumber(question.revisionNumber());
            item.setPoints(question.points());
            item.setAwarded(outcome.awarded());
            item.setStatus(outcome.status());
            item.setCorrectOptionIds(GradeAttemptCommand.sorted(question.correctOptionIds()));
            item.setSelectedOptionIds(GradeAttemptCommand.sorted(question.selectedOptionIds()));
            item.setTextAnswer(question.textAnswer());
            item.setCorrectText(question.correctText());
            grade.addItem(item);

            maxScore = maxScore.add(question.points());
            if (outcome.status() == GradeItemStatus.AUTO_GRADED) {
                maxAutoScore = maxAutoScore.add(question.points());
                autoScore = autoScore.add(outcome.awarded());
            } else {
                pendingManual++;
            }
        }
        grade.setAutoScore(autoScore);
        grade.setMaxAutoScore(maxAutoScore);
        grade.setMaxScore(maxScore);
        grade.setPendingManualCount(pendingManual);
        return grade;
    }

    private AttemptGradeResult result(AttemptGrade grade, boolean alreadyGraded) {
        Map<UUID, AttemptManualGrade> manual = grade.getPendingManualCount() == 0 ? Map.of()
                : manualGrades.findLatestByGradeId(grade.getId()).stream()
                .collect(Collectors.toMap(row -> row.getItem().getId(), Function.identity()));
        BigDecimal manualScore = ZERO;
        List<AttemptGradeResult.Item> items = new ArrayList<>();
        for (AttemptGradeItem item : grade.getItems()) {
            AttemptManualGrade row = manual.get(item.getId());
            if (row == null) {
                items.add(new AttemptGradeResult.Item(item.getAssessmentQuestionId(), item.getStatus(), item.getPoints(),
                        item.getAwarded(), item.getRevisionNumber(), 0, null, null, null));
            } else {
                manualScore = manualScore.add(row.getScore());
                items.add(new AttemptGradeResult.Item(item.getAssessmentQuestionId(), GradeItemStatus.MANUAL_GRADED,
                        item.getPoints(), row.getScore(), item.getRevisionNumber(), row.getVersion(), row.getComment(),
                        row.getGraderName(), row.getGradedAt()));
            }
        }
        int pending = grade.getPendingManualCount() - manual.size();
        return new AttemptGradeResult(grade.getId(), grade.getAttemptId(), statusOf(grade, pending),
                grade.getFormulaVersion(), grade.getAutoScore(), manualScore, grade.getMaxAutoScore(),
                grade.getMaxScore(), pending, alreadyGraded, grade.getGradedAt(), items);
    }

    private static GradeStatus statusOf(AttemptGrade grade, int pending) {
        return grade.getPendingManualCount() > 0 && pending == 0 ? GradeStatus.REVIEWED : grade.getStatus();
    }

    private void validate(GradeAttemptCommand command) {
        Map<String, List<String>> errors = new LinkedHashMap<>();
        boolean hasUser = command.userId() != null;
        boolean hasParticipant = command.participantId() != null;
        if (hasUser == hasParticipant) {
            add(errors, "owner", "Exactly one of user_id and participant_id is required");
        }
        if (command.questions() == null || command.questions().isEmpty()) {
            add(errors, "questions", "At least one question is required");
        } else {
            Set<UUID> seen = new HashSet<>();
            for (int i = 0; i < command.questions().size(); i++) {
                validateQuestion("questions[" + i + "]", command.questions().get(i), seen, errors);
            }
        }
        if (!errors.isEmpty()) {
            throw new BusinessValidationException(errors);
        }
    }

    private void validateQuestion(String path, Question question, Set<UUID> seen, Map<String, List<String>> errors) {
        if (!seen.add(question.assessmentQuestionId())) {
            add(errors, path + ".assessment_question_id", "The question appears more than once");
        }
        if (question.points().signum() < 0) {
            add(errors, path + ".points", "Points must not be negative");
        }
        if (question.revisionNumber() < 1) {
            add(errors, path + ".revision_number", "The revision number must be at least 1");
        }
        if (question.kind().autoGraded() && question.correctOptionIds().isEmpty()) {
            add(errors, path + ".correct_option_ids", "An auto-graded question needs at least one correct option");
        }
        if (question.textAnswer() != null && question.textAnswer().length() > MAX_TEXT_ANSWER_CHARS) {
            add(errors, path + ".text_answer", "At most " + MAX_TEXT_ANSWER_CHARS + " characters are allowed");
        }
        if (question.correctText() != null && question.correctText().length() > MAX_CORRECT_TEXT_CHARS) {
            add(errors, path + ".correct_text", "At most " + MAX_CORRECT_TEXT_CHARS + " characters are allowed");
        }
        if (question.correctOptionIds().size() > MAX_OPTIONS_PER_QUESTION
                || question.selectedOptionIds().size() > MAX_OPTIONS_PER_QUESTION) {
            add(errors, path, "Too many options");
        }
    }

    private void add(Map<String, List<String>> errors, String field, String message) {
        errors.computeIfAbsent(field, key -> new ArrayList<>()).add(message);
    }
}
