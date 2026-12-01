package org.example.gradingservice.service.impl;

import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.domain.*;
import org.example.gradingservice.dto.AssessmentRubricVersion;
import org.example.gradingservice.repository.ReviewRubricSnapshotRepository;
import org.example.gradingservice.service.AssessmentRubricProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ReviewSnapshotImportService {
    private final AssessmentRubricProvider rubrics;
    private final ReviewRubricSnapshotRepository snapshots;
    @Transactional
    public ReviewRubricSnapshot capture(ReviewAssignment assignment, UUID rubricId, Integer versionNumber) {
        // Snapshot đã gắn với phân công thì giữ nguyên, kể cả cấu hình version đã đổi.
        Optional<ReviewRubricSnapshot> existing = snapshots.findByAssignment_IdAndTenantId(assignment.getId(), assignment.getTenantId());
        if (existing.isPresent()) return existing.get();
        AssessmentRubricVersion source = rubrics.getVersion(assignment.getTenantId(), rubricId, versionNumber);
        ReviewRubricSnapshot snapshot = new ReviewRubricSnapshot();
        snapshot.setAssignment(assignment);
        snapshot.setTenantId(assignment.getTenantId());
        snapshot.setRubricVersionId(source.getId());
        snapshot.setSourceRubricId(source.getRubricId());
        snapshot.setSourceVersionNumber(source.getVersionNumber());
        snapshot.setCreatedBy(assignment.getCreatedBy());
        snapshot.setUpdatedBy(assignment.getCreatedBy());
        for (AssessmentRubricVersion.Criterion item : source.getCriteria()) {
            ReviewSnapshotCriterion criterion = new ReviewSnapshotCriterion();
            criterion.setTenantId(assignment.getTenantId());
            criterion.setSourceCriterionId(item.getCriterionId());
            criterion.setName(item.getName());
            criterion.setDescription(item.getDescription());
            criterion.setDisplayOrder(item.getDisplayOrder());
            criterion.setMaxScore(item.getMaxScore());
            criterion.setCreatedBy(assignment.getCreatedBy());
            criterion.setUpdatedBy(assignment.getCreatedBy());
            snapshot.addCriterion(criterion);
        }
        return snapshots.save(snapshot);
    }
}
