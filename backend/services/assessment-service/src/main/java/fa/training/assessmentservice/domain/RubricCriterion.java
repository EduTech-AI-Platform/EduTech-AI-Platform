package fa.training.assessmentservice.domain;

import fa.training.assessmentservice.base.crud.domain.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;

import java.math.BigDecimal;
import java.util.Objects;
import java.util.UUID;

@Entity
@Getter
@Immutable
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "rubric_criteria")
public class RubricCriterion extends BaseEntity {

    // Tiêu chí thuộc một phiên bản cụ thể, không gắn trực tiếp vào Rubric.
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(
            name = "rubric_version_id",
            nullable = false,
            updatable = false
    )

    private RubricVersion rubricVersion;

    @Column(nullable = false, updatable = false)
    private Long tenantId;

    @Column(nullable = false, length = 255, updatable = false)
    private String name;

    @Column(length = 2000, updatable = false)
    private String description;

    @Column(nullable = false, updatable = false)
    private Integer displayOrder;

    // Nullable để giữ các phiên bản lịch sử chưa có phân bổ điểm.
    @Column(name = "max_score", precision = 4, scale = 2, updatable = false)
    private BigDecimal maxScore;

    public RubricCriterion(
            RubricVersion rubricVersion,
            String name,
            String description,
            int displayOrder,
            BigDecimal maxScore) {

        Objects.requireNonNull(
                rubricVersion, "Rubric version is required"
        );

        if (rubricVersion.getId() == null) {
            throw new IllegalArgumentException(
                    "Rubric version must be saved first"
            );
        }

        if (name == null || name.isBlank() || name.length() > 255) {
            throw new IllegalArgumentException(
                    "Criterion name is required and must not exceed 255 characters"
            );
        }

        if (description != null && description.length() > 2000) {
            throw new IllegalArgumentException(
                    "Criterion description must not exceed 2000 characters"
            );
        }

        if (displayOrder < 1) {
            throw new IllegalArgumentException(
                    "Display order must be greater than zero"
            );
        }

        if (maxScore == null || maxScore.signum() <= 0
                || maxScore.compareTo(BigDecimal.TEN) > 0
                || maxScore.scale() > 2) {
            throw new IllegalArgumentException("Maximum score must be positive, at most 10 and have at most 2 decimal places");
        }

        this.maxScore = maxScore;
        this.rubricVersion = rubricVersion;
        this.tenantId = rubricVersion.getTenantId();
        this.name = name;
        this.description = description;
        this.displayOrder = displayOrder;
    }

}
