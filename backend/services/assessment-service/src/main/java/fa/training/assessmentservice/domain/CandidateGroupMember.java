package fa.training.assessmentservice.domain;

import fa.training.assessmentservice.base.crud.domain.BaseEntity;
import fa.training.assessmentservice.enums.InvitationEmailStatus;
import fa.training.assessmentservice.enums.InvitationStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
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
@Table(name = "candidate_group_members")
public class CandidateGroupMember extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "group_id", nullable = false, updatable = false)
    private CandidateGroup group;

    @Column(nullable = false, length = 254)
    private String email;

    @Column(name = "full_name", nullable = false, length = 150)
    private String fullName;

    @Enumerated(EnumType.STRING)
    @Column(name = "invitation_status", nullable = false, length = 20)
    private InvitationStatus invitationStatus = InvitationStatus.NOT_INVITED;

    @Column(name = "invitation_token_hash", length = 64)
    private String invitationTokenHash;

    @Column(name = "invited_at")
    private Instant invitedAt;

    @Column(name = "invitation_expires_at")
    private Instant invitationExpiresAt;

    @ColumnDefault("0")
    @Column(name = "invitation_count", nullable = false)
    private int invitationCount;

    @ColumnDefault("'NOT_SENT'")
    @Enumerated(EnumType.STRING)
    @Column(name = "invitation_email_status", nullable = false, length = 20)
    private InvitationEmailStatus invitationEmailStatus = InvitationEmailStatus.NOT_SENT;

    @ColumnDefault("0")
    @Column(name = "invitation_email_attempts", nullable = false)
    private int invitationEmailAttempts;

    @Column(name = "invitation_email_next_at")
    private Instant invitationEmailNextAt;

    @Column(name = "invitation_email_at")
    private Instant invitationEmailAt;

    @Column(name = "invitation_email_error", length = 300)
    private String invitationEmailError;

    @Column(name = "invitation_email_zone", length = 64)
    private String invitationEmailZone;

    public void requestEmail(Instant now, String zone) {
        invitationEmailStatus = InvitationEmailStatus.PENDING;
        invitationEmailAttempts = 0;
        invitationEmailNextAt = now;
        invitationEmailAt = null;
        invitationEmailError = null;
        invitationEmailZone = zone;
    }

    public void resetEmail() {
        invitationEmailStatus = InvitationEmailStatus.NOT_SENT;
        invitationEmailAttempts = 0;
        invitationEmailNextAt = null;
        invitationEmailAt = null;
        invitationEmailError = null;
        invitationEmailZone = null;
    }
}
