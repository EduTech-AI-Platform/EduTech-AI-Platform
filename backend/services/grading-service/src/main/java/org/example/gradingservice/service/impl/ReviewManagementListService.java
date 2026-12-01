package org.example.gradingservice.service.impl;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.domain.ReviewAssignment;
import org.example.gradingservice.domain.ReviewRound;
import org.example.gradingservice.domain.ReviewRubricSnapshot;
import org.example.gradingservice.domain.SubmissionReviewAssignment;
import org.example.gradingservice.dto.ReviewActor;
import org.example.gradingservice.dto.ReviewManagementPageResponse;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.example.gradingservice.helper.ReviewAssignmentManagementValidator;
import org.example.gradingservice.helper.ReviewPermissionGuard;
import org.example.gradingservice.helper.ReviewProgressReader;
import org.example.gradingservice.helper.ReviewQueryValidator;
import org.example.gradingservice.mapper.ReviewManagementListMapper;
import org.example.gradingservice.repository.ReviewAssignmentRepository;
import org.example.gradingservice.repository.ReviewRoundRepository;
import org.example.gradingservice.repository.ReviewRubricSnapshotRepository;
import org.example.gradingservice.repository.SubmissionReviewAssignmentRepository;
import org.example.gradingservice.service.ReviewAssignmentAccessProvider;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ReviewManagementListService {
    private final ReviewAssignmentAccessProvider access;
    private final ReviewPermissionGuard permissions;
    private final ReviewQueryValidator validator;
    private final ReviewAssignmentManagementValidator consistency;
    private final ReviewProgressReader progress;
    private final ReviewManagementListMapper mapper;
    private final SubmissionReviewAssignmentRepository submissions;
    private final ReviewAssignmentRepository children;
    private final ReviewRubricSnapshotRepository snapshots;
    private final ReviewRoundRepository rounds;

    @Transactional(readOnly = true)
    public ReviewManagementPageResponse list(int page, int size) {
        ReviewActor actor = access.requireAutomaticAssigner();
        validator.validateActor(actor);
        Set<UUID> scope = permissions.manageableAssessmentIds(actor);
        validator.validatePage(page, size);
        if (scope.isEmpty()) return new ReviewManagementPageResponse(List.of(), page, size, 0, 0);
        Page<SubmissionReviewAssignment> result = submissions.findByTenantIdAndAssessmentIdInAndRoundIdIsNotNull(
                actor.getTenantId(), scope, PageRequest.of(page, size, Sort.by("assignedAt", "id")));
        return new ReviewManagementPageResponse(result.getContent().stream().map(parent -> {
            ReviewRound round = rounds.findById(parent.getRoundId()).filter(item -> actor.getTenantId().equals(item.getTenantId()))
                    .orElseThrow(this::inconsistent);
            consistency.roundMembers(round, List.of(parent));
            List<ReviewAssignment> assigned = children.findBySubmissionAssignmentIdAndTenantIdAndReviewerId(
                    parent.getId(), actor.getTenantId(), parent.getReviewerId());
            consistency.children(parent, assigned);
            ReviewRubricSnapshot snapshot = snapshots.findByAssignment_IdAndTenantId(assigned.get(0).getId(), actor.getTenantId()).orElseThrow(this::inconsistent);
            if (!parent.getRubricId().equals(snapshot.getSourceRubricId()) || !parent.getVersionNumber().equals(snapshot.getSourceVersionNumber())) throw inconsistent();
            return mapper.response(parent, round, progress.read(parent), snapshot);
        }).toList(), page, size, result.getTotalElements(), result.getTotalPages());
    }
    private ReviewIntegrationUnavailableException inconsistent() {
        return new ReviewIntegrationUnavailableException("Review management configuration or rubric snapshot is inconsistent");
    }
}
