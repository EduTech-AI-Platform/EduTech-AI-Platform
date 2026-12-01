package org.example.gradingservice.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import org.example.gradingservice.enums.ReviewType;

/** Internal configuration and lock for one generation of a tenant/assessment/type; never physically deleted. */
@Entity
@Table(name = "review_rounds", uniqueConstraints = @UniqueConstraint(name = "uk_review_round_generation", columnNames = {"tenant_id", "assessment_id", "type", "round_number"}))
@Getter
@Setter
public class ReviewRound {
    @Id private UUID id;
    @Column(nullable = false, updatable = false) private Long tenantId;
    @Column(nullable = false, updatable = false) private UUID assessmentId;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false, length = 10) private ReviewType type;
    @Column(nullable = false, updatable = false) private UUID rubricId;
    @Column(nullable = false, updatable = false) private Integer versionNumber;
    @Column(nullable = false, updatable = false) private boolean anonymous;
    @Column(nullable = false, updatable = false) private int roundNumber = 1;
    @Column(nullable = false) private boolean active = true;
    @Column(nullable = false) private long managementVersion;
    @Column(nullable = false, updatable = false) private Instant createdAt;
    @Column(nullable = false, updatable = false) private UUID createdBy;
    private Instant cancelledAt;
    private UUID cancelledBy;
}
