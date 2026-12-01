package org.example.gradingservice.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import lombok.NoArgsConstructor;
import org.example.gradingservice.base.crud.domain.BaseEntity;
import org.hibernate.annotations.Immutable;
import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Immutable
@Getter
@Setter
@NoArgsConstructor
@Table(name = "review_snapshot_criteria")
public class ReviewSnapshotCriterion extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "snapshot_id", nullable = false, updatable = false)
    private ReviewRubricSnapshot snapshot;
    @Column(nullable = false, updatable = false)
    private Long tenantId;
    @Column(updatable = false)
    private UUID sourceCriterionId;
    @Column(nullable = false, length = 255, updatable = false)
    private String name;
    @Column(length = 2000, updatable = false)
    private String description;
    @Column(nullable = false, updatable = false)
    private Integer displayOrder;
    @Column(nullable = false, precision = 4, scale = 2, updatable = false)
    private BigDecimal maxScore;
}
