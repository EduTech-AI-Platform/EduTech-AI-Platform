package fa.training.assessmentservice.domain;

import fa.training.assessmentservice.base.crud.domain.BaseEntity;
import fa.training.assessmentservice.enums.InviteLinkStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.ColumnDefault;

import java.time.Instant;

@Entity
@Getter
@Setter
@NoArgsConstructor
@Table(name = "candidate_groups", indexes = {
        @Index(name = "ux_candidate_group_access_token", columnList = "access_token", unique = true),
        @Index(name = "ux_candidate_group_assessment_name", columnList = "assessment_id, normalized_name", unique = true)
})
public class CandidateGroup extends BaseEntity {
    @Column(nullable = false, length = 100)
    private String name;

    @Column(name = "normalized_name", nullable = false, length = 100)
    private String normalizedName;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "assessment_id", nullable = false, updatable = false)
    private Assessment assessment;

    @Column(name = "starts_at")
    private Instant startsAt;

    @Column(name = "ends_at")
    private Instant endsAt;

    @Column(name = "owner_name", length = 255)
    private String ownerName;

    @ColumnDefault("replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')")
    @Column(name = "access_token", nullable = false, length = 64, updatable = false)
    private String accessToken;

    @ColumnDefault("'ACTIVE'")
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private InviteLinkStatus status = InviteLinkStatus.ACTIVE;

    @ColumnDefault("500")
    @Column(name = "max_participants", nullable = false)
    private int maxParticipants = 500;

    public boolean hasFixedWindow() {
        return startsAt != null && endsAt != null;
    }
}
