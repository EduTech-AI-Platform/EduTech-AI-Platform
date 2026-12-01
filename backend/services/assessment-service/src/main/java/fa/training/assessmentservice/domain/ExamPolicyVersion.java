package fa.training.assessmentservice.domain;

import fa.training.assessmentservice.base.crud.domain.BaseEntity;
import fa.training.assessmentservice.enums.PolicyVersionState;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.Version;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.util.ArrayList;
import java.util.List;

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(
        name = "exam_policy_versions",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_policy_revision",
                        columnNames = {"policy_id", "revision_number"}
                )
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ExamPolicyVersion extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "policy_id", nullable = false)
    ExamPolicy policy;

    @Column(name = "revision_number", nullable = false)
    int revisionNumber;

    @Builder.Default
    @Column(name = "config_schema_version", nullable = false)
    int configSchemaVersion = 1;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    PolicyVersionState state;

    @Version
    @Column(nullable = false)
    long version;

    @Builder.Default
    @OneToMany(mappedBy = "policyVersion")
    List<ExamPolicyRule> rules = new ArrayList<>();
}
