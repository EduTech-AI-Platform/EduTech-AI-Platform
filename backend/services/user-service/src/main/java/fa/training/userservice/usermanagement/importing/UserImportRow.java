package fa.training.userservice.usermanagement.importing;

import fa.training.userservice.base.crud.domain.BaseEntity;
import fa.training.userservice.usermanagement.rbac.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

@Entity
@Table(name = "user_import_rows")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class UserImportRow extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "batch_id", nullable = false)
    UserImportBatch batch;

    @Column(name = "row_number", nullable = false)
    int rowNumber;

    @Column(name = "raw_data", nullable = false, columnDefinition = "TEXT")
    String rawData;

    @Column(name = "email", length = 254)
    String email;

    @Column(name = "error_details", columnDefinition = "TEXT")
    String errorDetails;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    UserImportRowStatus status;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    User user;

    @Column(name = "invitation_email_status", length = 20)
    String invitationEmailStatus;
}
