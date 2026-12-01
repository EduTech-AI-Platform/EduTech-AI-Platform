package org.example.gradingservice.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.example.gradingservice.base.crud.domain.BaseEntity;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Getter
@Setter
@NoArgsConstructor
@Table(name = "attempt_manual_grades", uniqueConstraints = @UniqueConstraint(
        name = "uk_manual_grade_item_version", columnNames = {"item_id", "version"}))
public class AttemptManualGrade extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "item_id", nullable = false, updatable = false)
    private AttemptGradeItem item;

    @Column(nullable = false, updatable = false)
    private int version;

    @Column(nullable = false, updatable = false, precision = 8, scale = 2)
    private BigDecimal score;

    @Column(updatable = false, length = 2000)
    private String comment;

    @Column(updatable = false, length = 500)
    private String reason;

    @Column(name = "grader_user_id", nullable = false, updatable = false)
    private Long graderUserId;

    @Column(name = "grader_name", nullable = false, updatable = false, length = 150)
    private String graderName;

    @Column(name = "graded_at", nullable = false, updatable = false)
    private Instant gradedAt;
}
