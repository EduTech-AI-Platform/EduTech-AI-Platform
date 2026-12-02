package fa.training.userservice.usermanagement.rbac.role;

import fa.training.userservice.base.crud.domain.BaseEntity;
import fa.training.userservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.userservice.base.dataio.exporter.annotation.ExportField;
import fa.training.userservice.base.dataio.importer.annotation.ImportField;
import fa.training.userservice.base.dataio.template.annotation.ImportEntity;
import fa.training.userservice.init.annotation.ResourceMenu;
import fa.training.userservice.init.annotation.ResourcePermission;
import fa.training.userservice.usermanagement.rbac.permission.Permission;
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
@Table(name = "roles")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("role")
@ExportEntity(fileName = "roles", sheetName = "Roles")
@ResourcePermission("ROLE")
@ResourceMenu(
        title = "Roles",
        group = "RBAC Management",
        icon = "roles",
        url = "/roles",
        order = 4,
        permission = "ROLE_READ"
)
public class Role extends BaseEntity {

    @Column(unique = true, nullable = false, length = 100)
    @ImportField(name = "Name", required = true)
    @ExportField(name = "Name")
    String name;

    @Column
    @ImportField(name = "Description")
    @ExportField(name = "Description")
    String description;

    @Builder.Default
    @ManyToMany(fetch = FetchType.LAZY)
    @ExportField(name = "Permissions", relation = true, path = "name")
    @ImportField(name = "Permissions", lookupEntity = Permission.class, lookupField = "name", separator = ",")
    @JoinTable( name = "role_permissions",
                joinColumns = @JoinColumn(name = "role_id"),
                inverseJoinColumns = @JoinColumn(name = "permission_id"))
    Set<Permission> permissions = new HashSet<>();
}
