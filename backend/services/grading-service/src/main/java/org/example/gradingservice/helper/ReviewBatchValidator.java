package org.example.gradingservice.helper;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.dto.*;
import org.example.gradingservice.exception.ReviewConflictException;
import org.springframework.stereotype.Component;
/** Validate human corrections and AI proposals against server-side snapshots. */
@Component @RequiredArgsConstructor
public class ReviewBatchValidator {
    private final AnswerReviewValidator validator;
    public void validate(SubmissionReviewFormResponse form, SubmitSubmissionReviewRequest batch) {
        if (batch == null || batch.getAnswers() == null) throw new ReviewConflictException("All reviewable answers are required");
        Map<UUID,SubmissionReviewFormResponse.Answer> expected = new HashMap<>();
        for (SubmissionReviewFormResponse.Answer answer : form.getAnswers()) if (answer.isReviewable()) expected.put(answer.getAnswerId(),answer);
        Set<UUID> seen = new HashSet<>();
        for (SubmitAnswerReviewRequest answer : batch.getAnswers()) {
            validator.validateRequest(answer);
            SubmissionReviewFormResponse.Answer target = expected.get(answer.getAnswerId());
            if (target == null || !seen.add(answer.getAnswerId()) || answer.getType() != form.getType())
                throw new ReviewConflictException("Review answers do not match the assigned form");
            validator.validateDuplicateCriteria(answer);
            ReviewSubmissionContext context = new ReviewSubmissionContext();
            context.setRubricVersionId(target.getRubric().getRubricVersionId());
            context.setRubricSnapshotId(target.getRubric().getRubricSnapshotId());
            context.setCriteria(target.getRubric().getCriteria());
            validator.validateSelectedCriteria(answer,validator.validateSnapshot(context));
        }
        if (seen.isEmpty() || !seen.equals(expected.keySet())) throw new ReviewConflictException("Score exactly all reviewable answers");
    }
}
