package fa.training.assessmentservice.helper;

import fa.training.assessmentservice.domain.AssessmentAttempt;
import fa.training.assessmentservice.domain.AssessmentQuestion;
import fa.training.assessmentservice.domain.AttemptAnswer;
import fa.training.assessmentservice.domain.CandidateGroupMember;
import fa.training.assessmentservice.domain.QuestionOption;
import fa.training.assessmentservice.domain.QuestionRevision;
import fa.training.assessmentservice.enums.AttemptStatus;
import fa.training.assessmentservice.enums.AttemptSubmitReason;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.enums.QuestionEnums.QuizType;
import fa.training.assessmentservice.exception.AssessmentConflictException;
import fa.training.assessmentservice.exception.ResourceNotFoundException;
import fa.training.assessmentservice.repository.AssessmentAttemptRepository;
import fa.training.assessmentservice.repository.AssessmentQuestionRepository;
import fa.training.assessmentservice.repository.CandidateGroupMemberRepository;
import fa.training.assessmentservice.security.CurrentActor;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class AttemptGradingReader {
    private final AssessmentAttemptRepository attempts;
    private final AssessmentQuestionRepository selectedQuestions;
    private final CandidateGroupMemberRepository members;
    private final CandidateGroupAccess access;

    public record Option(String text, boolean correct, boolean selected) {
    }

    public record Question(UUID assessmentQuestionId, int orderIndex, QuestionType type, QuizType quizType,
                           String prompt, BigDecimal points, Integer minWords, Integer maxWords,
                           String expectedAnswer, String answerText, List<Option> options) {
    }

    public record Snapshot(UUID attemptId, int attemptNumber, Instant submittedAt, AttemptSubmitReason submitReason,
                           String candidateName, String candidateEmail, List<Question> questions) {
    }

    @Transactional(readOnly = true)
    public Snapshot read(CurrentActor actor, UUID assessmentId, UUID attemptId) {
        AssessmentAttempt attempt = attempts.findById(attemptId)
                .filter(found -> found.getAssessment().getId().equals(assessmentId))
                .orElseThrow(() -> new ResourceNotFoundException("Attempt not found"));
        String name;
        String email = null;
        if (attempt.getParticipantId() == null) {
            requireSeeAll(actor);
            name = "User #" + attempt.getUserId();
        } else {
            Optional<CandidateGroupMember> member = members.findWithGroupById(attempt.getParticipantId());
            if (member.isPresent()) {
                access.requireCanSeeMembersOf(actor, member.get().getGroup());
                name = member.get().getFullName();
                email = member.get().getEmail();
            } else {
                requireSeeAll(actor);
                name = "Removed participant";
            }
        }
        if (attempt.getStatus() != AttemptStatus.SUBMITTED) {
            throw new AssessmentConflictException("This attempt has not been submitted yet");
        }

        Map<UUID, AttemptAnswer> answers = attempt.getAnswers().stream()
                .collect(Collectors.toMap(answer -> answer.getAssessmentQuestion().getId(), Function.identity()));
        List<Question> questions = new ArrayList<>();
        for (AssessmentQuestion selected : selectedQuestions.findWithRevisionByAssessmentId(assessmentId)) {
            questions.add(question(selected, answers.get(selected.getId())));
        }
        return new Snapshot(attempt.getId(), attempt.getAttemptNumber(), attempt.getSubmittedAt(),
                attempt.getSubmitReason(), name, email, questions);
    }

    private void requireSeeAll(CurrentActor actor) {
        if (!access.canSeeAll(actor)) {
            throw new ResourceNotFoundException("Attempt not found");
        }
    }

    private static Question question(AssessmentQuestion selected, AttemptAnswer answer) {
        QuestionRevision revision = selected.getRevision();
        Set<UUID> picked = answer == null ? Set.of() : answer.getSelectedOptionIds();
        List<Option> options = revision.getOptions().stream()
                .sorted(Comparator.comparingInt(QuestionOption::getOrderIndex))
                .map(option -> new Option(option.getContent(), option.isCorrect(), picked.contains(option.getId())))
                .toList();
        boolean shortAnswer = revision.getQuizType() == QuizType.SHORT_ANSWER;
        return new Question(selected.getId(), selected.getOrderIndex(), revision.getType(), revision.getQuizType(),
                revision.getContent(), revision.getPoints(), revision.getMinWords(), revision.getMaxWords(),
                shortAnswer ? revision.getAnswer() : null, answer == null ? null : answer.getTextAnswer(), options);
    }
}
