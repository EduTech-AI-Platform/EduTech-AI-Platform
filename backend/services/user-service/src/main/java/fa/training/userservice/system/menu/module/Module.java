package fa.training.userservice.system.menu.module;

import fa.training.userservice.base.crud.domain.BaseEntity;
import fa.training.userservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.userservice.base.dataio.template.annotation.ImportEntity;
import fa.training.userservice.init.annotation.ResourceMenu;
import fa.training.userservice.init.annotation.ResourcePermission;
import fa.training.userservice.system.menu.module_groups.ModuleGroup;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "modules")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("module")
@ExportEntity(fileName = "modules", sheetName = "Modules")
@ResourcePermission("MENU")
@ResourceMenu(
        title = "Modules",
        group = "System Management",
        icon = "menus",
        url = "/menus",
        order = 2,
        permission = "MENU_READ"
)
public class Module extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "module_group_id", nullable = false)
    ModuleGroup moduleGroup;

    @Column(nullable = false, length = 100)
    String title;

    @Column(length = 500)
    String url;

    @Column(length = 50)
    String icon;

    @Column(length = 500)
    String description;

    @Builder.Default
    @Column(nullable = false)
    Integer displayOrder = 0;

    @Column(name = "required_permission_code", length = 100)
    String requiredPermissionCode;
}