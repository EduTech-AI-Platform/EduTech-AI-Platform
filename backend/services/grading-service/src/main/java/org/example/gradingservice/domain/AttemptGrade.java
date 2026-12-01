package org.example.gradingservice.domain;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.example.gradingservice.base.crud.domain.BaseEntity;
import org.example.gradingservice.enums.GradeStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Getter
@Setter
@NoArgsConstructor
@Table(name = "attempt_grades", uniqueConstraints = @UniqueConstraint(
        name = "uk_attempt_grade_attempt", columnNames = "attempt_id"))
public class AttemptGrade extends BaseEntity {
    @Column(name = "attempt_id", nullable = false, updatable = false)
    private UUID attemptId;

    @Column(name = "assessment_id", nullable = false, updatable = false)
    private UUID assessmentId;

    @Column(name = "user_id", updatable = false)
    private Long userId;

    @Column(name = "participant_id", updatable = false)
    private UUID participantId;

    @Column(name = "tenant_id", updatable = false)
    private Long tenantId;

    @Column(name = "request_hash", nullable = false, updatable = false, length = 64)
    private String requestHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private GradeStatus status;

    @Column(name = "formula_version", nullable = false, updatable = false, length = 40)
    private String formulaVersion;

    @Column(name = "auto_score", nullable = false, updatable = false, precision = 10, scale = 2)
    private BigDecimal autoScore;

    @Column(name = "max_auto_score", nullable = false, updatable = false, precision = 10, scale = 2)
    private BigDecimal maxAutoScore;

    @Column(name = "max_score", nullable = false, updatable = false, precision = 10, scale = 2)
    private BigDecimal maxScore;

    @Column(name = "pending_manual_count", nullable = false, updatable = false)
    private int pendingManualCount;

    @Column(name = "submitted_at", nullable = false, updatable = false)
    private Instant submittedAt;

    @Column(name = "graded_at", nullable = false, updatable = false)
    private Instant gradedAt;

    @OneToMany(mappedBy = "grade", cascade = CascadeType.PERSIST)
    @OrderBy("orderIndex ASC")
    private List<AttemptGradeItem> items = new ArrayList<>();

    public void addItem(AttemptGradeItem item) {
        item.setGrade(this);
        items.add(item);
    }
}
