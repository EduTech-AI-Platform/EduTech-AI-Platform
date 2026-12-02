package fa.training.userservice.usermanagement.rbac.permission;

import fa.training.userservice.base.crud.domain.BaseEntity;
import fa.training.userservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.userservice.base.dataio.exporter.annotation.ExportField;
import fa.training.userservice.base.dataio.importer.annotation.ImportField;
import fa.training.userservice.base.dataio.template.annotation.ImportEntity;
import fa.training.userservice.init.annotation.ResourceMenu;
import fa.training.userservice.init.annotation.ResourcePermission;
import fa.training.userservice.usermanagement.rbac.role.Role;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.util.HashSet;
import java.util.Set;

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "permissions", uniqueConstraints = {
        @UniqueConstraint(columnNames = "name"),
        @UniqueConstraint(columnNames = "code")
})
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("permission")
@ExportEntity(fileName = "permissions", sheetName = "Permissions")
@ResourcePermission("PERMISSION")
@ResourceMenu(
        title = "Permissions",
        group = "RBAC Management",
        icon = "permissions",
        url = "/permissions",
        order = 8,
        permission = "PERMISSION_READ"
)
public class Permission extends BaseEntity {

    @Column(nullable = false, length = 100)
    @ImportField(name = "Name", required = true)
    @ExportField(name = "Name")
    String name;

    @Column(nullable = false, unique = true, length = 100)
    String code;

    @Column
    @ImportField(name = "Description")
    @ExportField(name = "Description")
    String description;

    @Column(nullable = false, length = 50)
    @ImportField(name = "Resource", required = true)
    @ExportField(name = "Resource")
    String resource;

    @Column(length = 100)
    String moduleCode;

    @Column(length = 100)
    String functionCode;

    @Column(nullable = false, length = 50)
    @ImportField(name = "Action", required = true)
    @ExportField(name = "Action")
    String action;

    @Builder.Default
    @ManyToMany(mappedBy = "permissions", fetch = FetchType.LAZY)
    Set<Role> roles = new HashSet<>();

    @PrePersist
    @PreUpdate
    void ensureStableCode() {
        if (code == null || code.isBlank()) {
            code = (resource + "_" + action).toUpperCase();
        }
        if (moduleCode == null || moduleCode.isBlank()) {
            moduleCode = resource;
        }
        if (functionCode == null || functionCode.isBlank()) {
            functionCode = resource;
        }
    }
}