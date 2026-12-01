package fa.training.assessmentservice.domain;

import fa.training.assessmentservice.base.crud.domain.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;

import java.util.Objects;
import java.util.UUID;

@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Immutable
@Table(name = "rubric_versions", uniqueConstraints = {@UniqueConstraint(name = "uk_rubric_version_number", columnNames = {"rubric_id", "version_number"})})
public class RubricVersion extends BaseEntity {

    // Không cascade REMOVE để tránh vô tình xóa lịch sử.
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "rubric_id", nullable = false, updatable = false)
    private Rubric rubric;

    @Column(name = "tenant_id", nullable = false, updatable = false)
    private Long tenantId;

    @Column(name = "version_number", nullable = false, updatable = false)
    private Integer versionNumber;

    @Column(nullable = false, length = 255, updatable = false)
    private String title;

    @Column(length = 2000, updatable = false)
    private String description;

    public RubricVersion(Rubric rubric, int versionNumber) {
        Objects.requireNonNull(rubric, "Rubric is required");

        if (rubric.getId() == null) {
            throw new IllegalArgumentException("Rubric must be saved before creating a version");
        }

//        if (rubric.getTenantId() == null) {
//            throw new IllegalArgumentException("Tenant ID is required");
//        }

        if (versionNumber < 1) {
            throw new IllegalArgumentException("Version number must be greater than zero");
        }

        this.rubric = rubric;
        this.tenantId = rubric.getTenantId();
        this.versionNumber = versionNumber;

        // Sao chép giá trị tại thời điểm tạo phiên bản.
        this.title = rubric.getTitle();
        this.description = rubric.getDescription();
    }
}
