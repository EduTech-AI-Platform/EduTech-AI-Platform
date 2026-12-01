package org.example.gradingservice.helper;

import org.example.gradingservice.base.crud.validation.ValidationContext;
import org.example.gradingservice.dto.ReviewAnswerContent;
import org.example.gradingservice.dto.ReviewSubmittedWork;
import org.example.gradingservice.enums.ReviewAnswerType;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.springframework.stereotype.Component;
import java.util.*;

@Component
public class SubmissionPeerReviewPlanner {
    public Map<UUID, UUID> plan(Long tenantId, UUID assessmentId, List<ReviewSubmittedWork> works) {
        validateGroup(tenantId, assessmentId, works);
        Set<UUID> owners = new HashSet<>();
        works.forEach(work -> owners.add(work.getOwnerId()));
        ValidationContext errors = new ValidationContext();
        if (owners.size() < 2) errors.add("assessmentId", "At least two eligible submitted works are required for peer assignment");
        errors.throwIfErrors();
        List<UUID> ordered = owners.stream().sorted(Comparator.comparing(UUID::toString)).toList();
        Map<UUID, UUID> next = new HashMap<>();
        for (int index = 0; index < ordered.size(); index++) next.put(ordered.get(index), ordered.get((index + 1) % ordered.size()));
        Map<UUID, UUID> plan = new LinkedHashMap<>();
        works.stream().sorted(Comparator.comparing(work -> work.getSubmissionId().toString()))
                .forEach(work -> plan.put(work.getSubmissionId(), next.get(work.getOwnerId())));
        return plan;
    }

    public Map<UUID, UUID> planSelf(Long tenantId, UUID assessmentId, List<ReviewSubmittedWork> works) {
        validateGroup(tenantId, assessmentId, works);
        ValidationContext errors = new ValidationContext();
        if (works.isEmpty()) errors.add("assessmentId", "At least one submitted work is required for self-assessment");
        errors.throwIfErrors();
        Map<UUID, UUID> plan = new LinkedHashMap<>();
        works.stream().sorted(Comparator.comparing(work -> work.getSubmissionId().toString()))
                .forEach(work -> plan.put(work.getSubmissionId(), work.getOwnerId()));
        return plan;
    }

    public void validateGroup(Long tenantId, UUID assessmentId, List<ReviewSubmittedWork> works) {
        if (works == null) throw invalid();
        Set<UUID> submissions = new HashSet<>();
        Set<UUID> owners = new HashSet<>();
        Set<UUID> answerIds = new HashSet<>();
        for (ReviewSubmittedWork work : works) {
            if (work == null || !tenantId.equals(work.getTenantId()) || !assessmentId.equals(work.getAssessmentId())
                    || work.getSubmissionId() == null || work.getOwnerId() == null
                    || work.getAssessmentTitle() == null || work.getAssessmentTitle().isBlank() || work.getAssessmentTitle().length() > 255
                    || !submissions.add(work.getSubmissionId()) || !owners.add(work.getOwnerId())
                    || work.getAnswers() == null || work.getAnswers().isEmpty()) throw invalid();
            boolean reviewable = false;
            for (ReviewAnswerContent answer : work.getAnswers()) {
                if (answer == null || !tenantId.equals(answer.getTenantId()) || !work.getOwnerId().equals(answer.getOwnerId())
                        || answer.getAnswerId() == null || !answerIds.add(answer.getAnswerId()) || answer.getAnswerType() == null
                        || answer.getQuestionContent() == null || answer.getAnswerContent() == null) throw invalid();
                reviewable |= isReviewable(answer.getAnswerType());
            }
            if (!reviewable) throw invalid();
        }
    }

    public static boolean isReviewable(ReviewAnswerType type) {
        return type == ReviewAnswerType.ESSAY || type == ReviewAnswerType.CODING;
    }

    private ReviewIntegrationUnavailableException invalid() {
        return new ReviewIntegrationUnavailableException("Submitted works are invalid, ambiguous, or outside assessment/tenant scope");
    }
}
