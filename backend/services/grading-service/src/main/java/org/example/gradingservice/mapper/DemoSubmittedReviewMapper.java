package org.example.gradingservice.mapper;

import org.example.gradingservice.dto.*;
import org.example.gradingservice.enums.ReviewAnswerType;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.example.gradingservice.helper.SubmissionPeerReviewPlanner;
import org.springframework.stereotype.Component;
import java.util.*;

/** Maps only the reserved guest attempts exposed by the local Assessment endpoint. */
@Component
public class DemoSubmittedReviewMapper {
    public static final Long TENANT = 122L;
    public static final UUID ASSESSMENT = DemoAiFormMapper.ASSESSMENT;
    private static final Map<UUID, UUID> OWNERS = Map.of(
            UUID.fromString("e0121220-0000-4000-8000-000000000301"), UUID.fromString("e0121220-0000-4000-8000-000000000211"),
            UUID.fromString("e0121220-0000-4000-8000-000000000302"), UUID.fromString("e0121220-0000-4000-8000-000000000212"));

    public List<ReviewSubmittedWork> map(DemoAssessmentPayload payload) {
        if (payload == null || payload.getSubmissions() == null) throw invalid();
        List<ReviewSubmittedWork> result = new ArrayList<>();
        for (DemoAssessmentPayload.Work work : payload.getSubmissions()) {
            if (work == null || work.getAttemptId() == null || !OWNERS.containsKey(work.getAttemptId()) || !ASSESSMENT.equals(work.getAssessmentId())
                    || !"SUBMITTED".equals(work.getStatus()) || work.getSubmittedAt() == null
                    || work.getAnswers() == null || work.getAnswers().size() != 3) throw invalid();
            UUID owner = OWNERS.get(work.getAttemptId());
            if (!owner.equals(work.getParticipantId())) throw invalid();
            Set<Integer> orders = new HashSet<>();
            for (DemoAssessmentPayload.Answer answer : work.getAnswers()) {
                if (answer == null || answer.getQuestionOrder() < 1 || !orders.add(answer.getQuestionOrder())) throw invalid();
            }
            List<ReviewAnswerContent> answers = work.getAnswers().stream()
                    .sorted(Comparator.comparingInt(DemoAssessmentPayload.Answer::getQuestionOrder))
                    .map(answer -> new ReviewAnswerContent(TENANT, answer.getAnswerId(), owner, ReviewAnswerType.ESSAY,
                            answer.getQuestionContent(), answer.getAnswerContent(), null)).toList();
            result.add(new ReviewSubmittedWork(TENANT, ASSESSMENT, work.getAssessmentTitle(), work.getAttemptId(), owner, answers));
        }
        new SubmissionPeerReviewPlanner().validateGroup(TENANT, ASSESSMENT, result);
        return List.copyOf(result);
    }

    private ReviewIntegrationUnavailableException invalid() {
        return new ReviewIntegrationUnavailableException("Submitted sample works are incomplete or outside the configured sample assessment");
    }
}
