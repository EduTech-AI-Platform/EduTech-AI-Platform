package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.base.crud.validation.ValidationContext;
import fa.training.assessmentservice.config.AttemptProperties;
import fa.training.assessmentservice.domain.Assessment;
import fa.training.assessmentservice.domain.AssessmentAttempt;
import fa.training.assessmentservice.domain.AssessmentQuestion;
import fa.training.assessmentservice.domain.AttemptAnswer;
import fa.training.assessmentservice.domain.AttemptGradingOutbox;
import fa.training.assessmentservice.domain.AttemptOwner;
import fa.training.assessmentservice.dto.AttemptDTO;
import fa.training.assessmentservice.dto.AttemptInfoDTO;
import fa.training.assessmentservice.dto.AttemptSummaryDTO;
import fa.training.assessmentservice.dto.MyAttemptsDTO;
import fa.training.assessmentservice.dto.StartedAttempt;
import fa.training.assessmentservice.dto.request.SaveAnswersRequest;
import fa.training.assessmentservice.dto.request.SaveAnswersRequest.AnswerInput;
import fa.training.assessmentservice.dto.response.SaveAnswersResponse;
import fa.training.assessmentservice.enums.AssessmentStatus;
import fa.training.assessmentservice.enums.AssessmentType;
import fa.training.assessmentservice.enums.AttemptStatus;
import fa.training.assessmentservice.enums.AttemptSubmitReason;
import fa.training.assessmentservice.exception.AssessmentConflictException;
import fa.training.assessmentservice.exception.BusinessValidationException;
import fa.training.assessmentservice.exception.ResourceNotFoundException;
import fa.training.assessmentservice.helper.AttemptAnswerValidator;
import fa.training.assessmentservice.mapper.AttemptMapper;
import fa.training.assessmentservice.repository.AssessmentAttemptRepository;
import fa.training.assessmentservice.repository.AssessmentQuestionRepository;
import fa.training.assessmentservice.repository.AssessmentRepository;
import fa.training.assessmentservice.repository.AttemptGradingOutboxRepository;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.service.AttemptEligibility;
import fa.training.assessmentservice.service.AttemptService;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@Transactional
@RequiredArgsConstructor
public class AttemptServiceImpl implements AttemptService {

    private final AssessmentRepository assessments;
    private final AssessmentAttemptRepository attempts;
    private final AssessmentQuestionRepository selectedQuestions;
    private final AttemptAnswerValidator validator;
    private final AttemptMapper mapper;
    private final AttemptEligibility eligibility;
    private final AttemptProperties properties;
    private final Clock clock;
    private final TransactionTemplate transaction;
    private final AttemptGradingOutboxRepository gradingOutbox;

    @Override
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public StartedAttempt start(CurrentActor actor, UUID assessmentId) {
        try {
            return transaction.execute(status -> startOrResume(actor, assessmentId));
        } catch (DataIntegrityViolationException concurrentStart) {
            return transaction.execute(status -> startOrResume(actor, assessmentId));
        }
    }

    @Override
    public AttemptDTO get(CurrentActor actor, UUID attemptId) {
        Instant now = clock.instant();
        AssessmentAttempt attempt = owned(actor, attemptId);
        expireIfDue(attempt, now);
        return view(attempt, now);
    }

    @Override
    @Transactional(noRollbackFor = AssessmentConflictException.class)
    public SaveAnswersResponse saveAnswers(CurrentActor actor, UUID attemptId, SaveAnswersRequest request) {
        Instant now = clock.instant();
        AssessmentAttempt attempt = owned(actor, attemptId);
        if (attempt.getStatus() != AttemptStatus.IN_PROGRESS) {
            throw new AssessmentConflictException("Attempt is already submitted");
        }
        if (!now.isBefore(attempt.getDeadlineAt())) {
            finalize(attempt, AttemptSubmitReason.TIMEOUT, now);
            throw new AssessmentConflictException("Attempt time is over");
        }
        apply(attempt, request.answers(), now);
        return new SaveAnswersResponse(now, mapper.remainingSeconds(attempt, now), attempt.getAnswers().size());
    }

    @Override
    public AttemptDTO submit(CurrentActor actor, UUID attemptId, SaveAnswersRequest finalAnswers) {
        Instant now = clock.instant();
        AssessmentAttempt attempt = owned(actor, attemptId);
        if (attempt.getStatus() == AttemptStatus.IN_PROGRESS) {
            Instant lastAccepted = attempt.getDeadlineAt().plus(properties.submitGrace());
            if (finalAnswers != null && now.isBefore(lastAccepted)) {
                apply(attempt, finalAnswers.answers(), now);
            }
            finalize(attempt, now.isBefore(attempt.getDeadlineAt())
                    ? AttemptSubmitReason.USER : AttemptSubmitReason.TIMEOUT, now);
        }
        return view(attempt, now);
    }

    @Override
    public MyAttemptsDTO mine(CurrentActor actor, UUID assessmentId) {
        Instant now = clock.instant();
        AttemptOwner owner = ownerOf(actor);
        eligibility.admit(actor, assessmentId);
        Assessment assessment = published(assessmentId);
        List<AssessmentAttempt> mine = attempts.findByAssessment_IdAndOwnerKeyOrderByAttemptNumberAsc(assessmentId, owner.key());
        mine.forEach(attempt -> expireIfDue(attempt, now));
        List<AttemptSummaryDTO> summaries = mine.stream().map(mapper::toSummary).toList();
        int used = summaries.size();
        return new MyAttemptsDTO(assessment.getMaxAttempts(), used, Math.max(0, assessment.getMaxAttempts() - used), summaries);
    }

    @Override
    @Transactional(readOnly = true)
    public AttemptInfoDTO info(UUID attemptId) {
        Instant now = clock.instant();
        AssessmentAttempt attempt = attempts.findById(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("Attempt not found"));
        boolean overdue = attempt.getStatus() == AttemptStatus.IN_PROGRESS && !now.isBefore(attempt.getDeadlineAt());
        return new AttemptInfoDTO(
                attempt.getId(),
                attempt.getAssessment().getId(),
                attempt.getUserId(),
                attempt.getParticipantId(),
                overdue ? AttemptStatus.SUBMITTED : attempt.getStatus(),
                attempt.getStartedAt(),
                attempt.getDeadlineAt(),
                overdue ? attempt.getDeadlineAt() : attempt.getSubmittedAt());
    }

    @Override
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public int finalizeExpired() {
        List<UUID> due = attempts.findIdsByStatusAndDeadlineAtBefore(AttemptStatus.IN_PROGRESS, clock.instant());
        int finalized = 0;
        for (UUID id : due) {
            Integer done = transaction.execute(status -> finalizeIfDue(id));
            finalized += done == null ? 0 : done;
        }
        return finalized;
    }

    private int finalizeIfDue(UUID attemptId) {
        Instant now = clock.instant();
        return attempts.findByIdForUpdate(attemptId)
                .filter(attempt -> attempt.getStatus() == AttemptStatus.IN_PROGRESS)
                .filter(attempt -> !now.isBefore(attempt.getDeadlineAt()))
                .map(attempt -> {
                    finalize(attempt, AttemptSubmitReason.TIMEOUT, now);
                    return 1;
                })
                .orElse(0);
    }

    private StartedAttempt startOrResume(CurrentActor actor, UUID assessmentId) {
        AttemptOwner owner = ownerOf(actor);
        Optional<Instant> hardStop = eligibility.admit(actor, assessmentId);
        Assessment assessment = published(assessmentId);
        Instant now = clock.instant();

        var open = attempts.findFirstByAssessment_IdAndOwnerKeyAndStatus(assessmentId, owner.key(), AttemptStatus.IN_PROGRESS);
        if (open.isPresent()) {
            AssessmentAttempt current = open.get();
            if (now.isBefore(current.getDeadlineAt())) {
                return new StartedAttempt(view(current, now), false);
            }
            finalize(current, AttemptSubmitReason.TIMEOUT, now);
            attempts.saveAndFlush(current);
        }

        requireTakeable(assessment, now);
        int used = attempts.countByAssessment_IdAndOwnerKey(assessmentId, owner.key());
        if (used >= assessment.getMaxAttempts()) {
            throw new AssessmentConflictException("Attempt limit reached");
        }
        List<AssessmentQuestion> questions = selectedQuestions.findWithRevisionByAssessmentId(assessmentId);
        if (questions.isEmpty()) {
            throw invalid("questions", "Assessment has no questions");
        }

        AssessmentAttempt attempt = new AssessmentAttempt();
        attempt.setAssessment(assessment);
        attempt.setOwner(owner);
        attempt.setAttemptNumber(used + 1);
        attempt.setStatus(AttemptStatus.IN_PROGRESS);
        attempt.setStartedAt(now);
        attempt.setDeadlineAt(deadline(assessment, now, hardStop));
        attempts.saveAndFlush(attempt);
        return new StartedAttempt(mapper.toDto(attempt, questions, now), true);
    }

    private Assessment published(UUID assessmentId) {
        return assessments.findById(assessmentId)
                .filter(assessment -> assessment.getStatus() == AssessmentStatus.PUBLISHED)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment not found"));
    }

    private void requireTakeable(Assessment assessment, Instant now) {
        ValidationContext context = new ValidationContext();
        if (assessment.getType() != AssessmentType.QUIZ && assessment.getType() != AssessmentType.ESSAY
                && assessment.getType() != AssessmentType.CODING && assessment.getType() != AssessmentType.MIXED) {
            context.add("type", "This assessment type cannot be taken online yet");
        }
        context.throwIfErrors();
    }

    private Instant deadline(Assessment assessment, Instant startedAt, Optional<Instant> hardStop) {
        Instant deadline = startedAt.plus(Duration.ofMinutes(assessment.getDurationMinutes()));
        if (hardStop.isPresent() && hardStop.get().isBefore(deadline)) {
            deadline = hardStop.get();
        }
        return deadline;
    }

    private AssessmentAttempt owned(CurrentActor actor, UUID attemptId) {
        String ownerKey = ownerOf(actor).key();
        AssessmentAttempt attempt = attempts.findByIdForUpdate(attemptId)
                .filter(found -> found.getOwnerKey().equals(ownerKey))
                .orElseThrow(() -> new ResourceNotFoundException("Attempt not found"));
        eligibility.verifySession(actor, attempt.getAssessment().getId());
        return attempt;
    }

    private AttemptOwner ownerOf(CurrentActor actor) {
        if (actor == null) {
            throw new AccessDeniedException("Authentication is required");
        }
        return actor.attemptOwner();
    }

    private void expireIfDue(AssessmentAttempt attempt, Instant now) {
        if (attempt.getStatus() == AttemptStatus.IN_PROGRESS && !now.isBefore(attempt.getDeadlineAt())) {
            finalize(attempt, AttemptSubmitReason.TIMEOUT, now);
        }
    }

    private void finalize(AssessmentAttempt attempt, AttemptSubmitReason reason, Instant now) {
        attempt.setStatus(AttemptStatus.SUBMITTED);
        attempt.setSubmitReason(reason);
        attempt.setSubmittedAt(reason == AttemptSubmitReason.TIMEOUT ? attempt.getDeadlineAt() : now);
        enqueueForGrading(attempt, now);
    }

    private void enqueueForGrading(AssessmentAttempt attempt, Instant now) {
        if (!gradingOutbox.existsById(attempt.getId())) {
            gradingOutbox.save(AttemptGradingOutbox.pending(attempt.getId(), now));
        }
    }

    private AttemptDTO view(AssessmentAttempt attempt, Instant now) {
        return mapper.toDto(attempt, selectedQuestions.findWithRevisionByAssessmentId(attempt.getAssessment().getId()), now);
    }

    private void apply(AssessmentAttempt attempt, List<AnswerInput> inputs, Instant now) {
        Map<UUID, AssessmentQuestion> questions = selectedQuestions
                .findWithRevisionByAssessmentId(attempt.getAssessment().getId()).stream()
                .collect(Collectors.toMap(AssessmentQuestion::getId, Function.identity()));
        validator.validate(inputs, questions);

        Map<UUID, AttemptAnswer> existing = attempt.getAnswers().stream()
                .collect(Collectors.toMap(answer -> answer.getAssessmentQuestion().getId(), Function.identity()));
        for (AnswerInput input : inputs) {
            Set<UUID> selected = new LinkedHashSet<>(input.selectedOptionIds() == null ? List.of() : input.selectedOptionIds());
            String text = input.text() == null || input.text().isBlank() ? null : input.text();
            AttemptAnswer answer = existing.get(input.questionId());
            if (selected.isEmpty() && text == null) {
                if (answer != null) {
                    attempt.getAnswers().remove(answer);
                }
                continue;
            }
            if (answer == null) {
                answer = new AttemptAnswer();
                answer.setAttempt(attempt);
                answer.setAssessmentQuestion(questions.get(input.questionId()));
                attempt.getAnswers().add(answer);
            }
            answer.getSelectedOptionIds().clear();
            answer.getSelectedOptionIds().addAll(selected);
            answer.setTextAnswer(text);
            answer.setSavedAt(now);
        }
    }

    private BusinessValidationException invalid(String field, String message) {
        return new BusinessValidationException(Map.of(field, List.of(message)));
    }
}
