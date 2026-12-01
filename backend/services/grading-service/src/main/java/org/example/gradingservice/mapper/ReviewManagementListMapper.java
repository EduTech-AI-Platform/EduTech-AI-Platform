package org.example.gradingservice.mapper;

import org.example.gradingservice.domain.ReviewRound;
import org.example.gradingservice.domain.ReviewRubricSnapshot;
import org.example.gradingservice.domain.SubmissionReviewAssignment;
import org.example.gradingservice.dto.ReviewManagementAssignmentResponse;
import org.example.gradingservice.dto.ReviewProgress;
import org.example.gradingservice.dto.ReviewSubmissionContext;
import org.springframework.stereotype.Component;

@Component
public class ReviewManagementListMapper {
    public ReviewManagementAssignmentResponse response(SubmissionReviewAssignment parent, ReviewRound round,
            ReviewProgress progress, ReviewRubricSnapshot snapshot) {
        return new ReviewManagementAssignmentResponse(parent.getId(), parent.getAssessmentId(), parent.getAssessmentTitle(),
                parent.getReviewerId(), parent.getOwnerId(), parent.getType(), parent.isAnonymous(), parent.getRubricId(),
                parent.getVersionNumber(), parent.getDueAt(), parent.getManagementVersion(), round.getManagementVersion(), round.getRoundNumber(), progress,
                snapshot.getCriteria().stream().map(item -> {
                    ReviewSubmissionContext.CriterionSnapshot criterion = new ReviewSubmissionContext.CriterionSnapshot();
                    criterion.setCriterionId(item.getSourceCriterionId() == null ? item.getId() : item.getSourceCriterionId());
                    criterion.setName(item.getName()); criterion.setDescription(item.getDescription());
                    criterion.setMaxScore(item.getMaxScore()); criterion.setDisplayOrder(item.getDisplayOrder());
                    return criterion;
                }).toList());
    }
}
