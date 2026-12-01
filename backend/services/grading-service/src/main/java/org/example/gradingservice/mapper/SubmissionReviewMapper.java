package org.example.gradingservice.mapper;

import org.example.gradingservice.domain.SubmissionReviewAssignment;
import org.example.gradingservice.domain.SubmissionReviewAnswer;
import org.example.gradingservice.domain.ReviewAssignment;
import org.example.gradingservice.domain.ReviewRubricSnapshot;
import org.example.gradingservice.dto.*;
import org.example.gradingservice.helper.SubmissionPeerReviewPlanner;
import org.springframework.stereotype.Component;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.example.gradingservice.exception.ResourceNotFoundException;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;

@Component
public class SubmissionReviewMapper {
    public ReviewRubricResponse historicalRubric(ReviewAssignment child, ReviewRubricSnapshot snapshot) {
        if (!child.getTenantId().equals(snapshot.getTenantId())) throw new ReviewIntegrationUnavailableException("Snapshot tenant mismatch");
        List<ReviewSubmissionContext.CriterionSnapshot> criteria = snapshot.getCriteria().stream().map(source -> {
            if (!child.getTenantId().equals(source.getTenantId())) throw new ReviewIntegrationUnavailableException("Criterion tenant mismatch");
            ReviewSubmissionContext.CriterionSnapshot item = new ReviewSubmissionContext.CriterionSnapshot();
            item.setCriterionId(source.getId()); item.setName(source.getName()); item.setDescription(source.getDescription());
            item.setDisplayOrder(source.getDisplayOrder()); item.setMaxScore(source.getMaxScore());
            return item;
        }).toList();
        return new ReviewRubricResponse(child.getId(), child.getAnswerId(), child.getType(), snapshot.getRubricVersionId(), snapshot.getId(), false, criteria);
    }

    public AssignedReviewResponse toAssigned(SubmissionReviewAssignment assignment) {
        AssignedReviewResponse result = new AssignedReviewResponse(assignment.getId(), null, assignment.getType(), null,
                null, assignment.getAssignedAt(), assignment.getDueAt());
        result.setAssessmentId(assignment.getAssessmentId());
        result.setSubmissionId(assignment.isAnonymous() ? null : assignment.getSubmissionId());
        result.setAnonymous(assignment.isAnonymous());
        result.setAssessmentTitle(assignment.getAssessmentTitle());
        result.setAnswerCount(assignment.getAnswers().size());
        return result;
    }

    public SubmissionReviewFormResponse toForm(SubmissionReviewAssignment assignment, Map<UUID, ReviewRubricResponse> rubrics) {
        return new SubmissionReviewFormResponse(assignment.getId(), assignment.isAnonymous(), assignment.getAssessmentId(), assignment.getAssessmentTitle(),
                assignment.isAnonymous() ? null : assignment.getSubmissionId(), assignment.getType(), assignment.getAnswers().stream().map(answer ->
                new SubmissionReviewFormResponse.Answer(publicAnswerId(assignment, answer.getAnswerId()), answer.getQuestionOrder(), answer.getAnswerType(),
                        answer.getQuestionContent(), answer.getAnswerContent(), answer.getLanguage(),
                        SubmissionPeerReviewPlanner.isReviewable(answer.getAnswerType()), rubrics.get(answer.getAnswerId()))).toList());
    }

    public SubmissionAssignmentResponse toCreated(SubmissionReviewAssignment assignment, List<CreateReviewAssignmentResponse> answers) {
        SubmissionAssignmentResponse result = new SubmissionAssignmentResponse(assignment.getId(), assignment.isAnonymous(), assignment.getAssessmentId(), assignment.getAssessmentTitle(),
                assignment.getSubmissionId(), assignment.getReviewerId(), assignment.getType(), assignment.getRubricId(),
                assignment.getVersionNumber(), assignment.getDueAt(), answers.stream().map(answer ->
                new SubmissionAssignmentResponse.AnswerReference(answer.getAnswerId(), answer.getRubricVersionId(), answer.getRubricSnapshotId())).toList());
        return result;
    }

    public SubmissionReviewAnswer snapshot(ReviewAnswerContent content, int questionOrder) {
        SubmissionReviewAnswer answer = new SubmissionReviewAnswer();
        answer.setAnswerId(content.getAnswerId());
        answer.setPublicAnswerId(UUID.randomUUID());
        answer.setQuestionOrder(questionOrder);
        answer.setAnswerType(content.getAnswerType());
        answer.setQuestionContent(content.getQuestionContent());
        answer.setAnswerContent(content.getAnswerContent());
        answer.setLanguage(content.getLanguage());
        return answer;
    }

    public UUID publicAnswerId(SubmissionReviewAssignment parent, UUID answerId) {
        if (!parent.isAnonymous()) return answerId;
        SubmissionReviewAnswer answer = parent.getAnswers().stream().filter(item -> item.getAnswerId().equals(answerId))
                .findFirst().orElseThrow(() -> new ResourceNotFoundException("Answer is not assigned in this submitted work"));
        if (answer.getPublicAnswerId() == null) throw new ReviewIntegrationUnavailableException("Anonymous answer alias is missing");
        return answer.getPublicAnswerId();
    }

    public SubmitAnswerReviewRequest toInternalRequest(SubmissionReviewAssignment parent, SubmitAnswerReviewRequest request) {
        if (!parent.isAnonymous()) return request;
        UUID internal = parent.getAnswers().stream().filter(answer -> request.getAnswerId().equals(answer.getPublicAnswerId()))
                .map(SubmissionReviewAnswer::getAnswerId).findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Answer is not assigned in this anonymous review"));
        SubmitAnswerReviewRequest normalized = new SubmitAnswerReviewRequest();
        normalized.setAnswerId(internal);
        normalized.setRequestId(request.getRequestId());
        normalized.setType(request.getType());
        normalized.setCriteria(request.getCriteria());
        return normalized;
    }

    public AnswerReviewResponse toReviewerResult(SubmissionReviewAssignment parent, AnswerReviewResponse result) {
        return new AnswerReviewResponse(result.getId(), publicAnswerId(parent, result.getAnswerId()), result.getType(),
                result.getRubricVersionId(), result.getRubricSnapshotId(), result.getSubmittedAt(),
                parent.isAnonymous() ? null : result.getReviewerId(), result.getCriteria(), result.getTotalScore());
    }

    public SubmissionReviewFormResponse legacy(ReviewSubmissionResponse old, ReviewRubricResponse rubric) {
        return new SubmissionReviewFormResponse(old.getAssignmentId(), false, null, null, null, old.getType(), List.of(
                new SubmissionReviewFormResponse.Answer(old.getAnswerId(), 1, old.getAnswerType(), old.getQuestionContent(),
                        old.getAnswerContent(), old.getLanguage(), true, rubric)));
    }
}
