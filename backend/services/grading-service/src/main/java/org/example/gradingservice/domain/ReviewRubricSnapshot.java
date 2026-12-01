package org.example.gradingservice.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.example.gradingservice.base.crud.domain.BaseEntity;
import org.hibernate.annotations.Immutable;
import java.util.*;

@Entity
@Immutable
@Getter
@Setter
@NoArgsConstructor
@Table(name = "review_rubric_snapshots", uniqueConstraints = @UniqueConstraint(name = "uk_assignment_snapshot", columnNames = "assignment_id"))
public class ReviewRubricSnapshot extends BaseEntity {
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "assignment_id", nullable = false, updatable = false)
    private ReviewAssignment assignment;
    @Column(nullable = false, updatable = false)
    private Long tenantId;
    @Column(nullable = false, updatable = false)
    private UUID rubricVersionId;
    @Column(updatable = false)
    private UUID sourceRubricId;
    @Column(updatable = false)
    private Integer sourceVersionNumber;
    @OneToMany(mappedBy = "snapshot", cascade = CascadeType.PERSIST)
    @OrderBy("displayOrder ASC")
    private List<ReviewSnapshotCriterion> criteria = new ArrayList<>();
    public void addCriterion(ReviewSnapshotCriterion criterion) {
        criterion.setSnapshot(this);
        criteria.add(criterion);
    }
}
