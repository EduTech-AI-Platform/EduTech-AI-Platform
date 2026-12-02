package fa.training.userservice.usermanagement.importing;

import fa.training.userservice.base.crud.domain.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.time.LocalDateTime;

@Entity
@Table(name = "user_import_batches")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class UserImportBatch extends BaseEntity {
    @Column(nullable = false, length = 255)
    String originalFilename;

    @Column(nullable = false, length = 254)
    String actor;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    UserImportBatchStatus status;

    @Builder.Default
    @Column(nullable = false)
    int totalRows = 0;

    @Builder.Default
    @Column(nullable = false)
    int validRows = 0;

    @Builder.Default
    @Column(nullable = false)
    int invalidRows = 0;

    @Builder.Default
    @Column(nullable = false)
    int processedRows = 0;

    @Builder.Default
    @Column(nullable = false)
    int importedRows = 0;

    @Builder.Default
    @Column(nullable = false)
    int failedRows = 0;

    LocalDateTime confirmedAt;
    LocalDateTime startedAt;
    LocalDateTime completedAt;
}
