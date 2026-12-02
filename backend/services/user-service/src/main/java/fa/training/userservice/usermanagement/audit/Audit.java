package fa.training.userservice.usermanagement.audit;

import fa.training.userservice.base.crud.domain.BaseEntity;
import fa.training.userservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.userservice.base.dataio.exporter.annotation.ExportField;
import fa.training.userservice.base.dataio.importer.annotation.ImportField;
import fa.training.userservice.base.dataio.template.annotation.ImportEntity;
import fa.training.userservice.init.annotation.ResourceMenu;
import fa.training.userservice.init.annotation.ResourcePermission;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.time.LocalDateTime;

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "audits")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("audit")
@ExportEntity(fileName = "audits", sheetName = "Audits")
@ResourcePermission(value = "AUDIT", actions = {"READ", "EXPORT"})
@ResourceMenu(
        title = "Audit log",
        group = "Administration",
        icon = "audits",
        url = "/audits",
        order = 1,
        permission = "AUDIT_READ"
)
public class Audit extends BaseEntity {

    @Transient
    @ExportField(name = "Timestamp", dateFormat = "yyyy-MM-dd HH:mm:ss")
    LocalDateTime timestamp;

    @Column(length = 50)
    @ExportField(name = "Module")
    String module;

    @Column(nullable = false, length = 100)
    @ImportField(name = "Actor", required = true)
    @ExportField(name = "Actor")
    String actor;

    @Column(nullable = false, length = 100)
    @ImportField(name = "Action", required = true)
    @ExportField(name = "Action")
    String action;

    @Column(nullable = false, length = 255)
    @ImportField(name = "Object", required = true)
    @ExportField(name = "Target Object")
    String object;

    @Column(nullable = false, length = 50)
    @ImportField(name = "Result")
    @ExportField(name = "Result")
    String result;

    @Column(columnDefinition = "TEXT")
    @ExportField(name = "Before State")
    String beforeState;

    @Column(columnDefinition = "TEXT")
    @ExportField(name = "After State")
    String afterState;

    @Column(columnDefinition = "TEXT")
    @ExportField(name = "Description")
    String description;

    @Column(length = 50)
    @ExportField(name = "IP Address")
    String ipAddress;

    @PostLoad
    @PrePersist
    public void initTimestamp() {
        if (getCreatedAt() != null) {
            this.timestamp = getCreatedAt();
        } else if (this.timestamp == null) {
            this.timestamp = LocalDateTime.now();
        }
    }
}
