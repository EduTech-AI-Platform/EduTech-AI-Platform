package fa.training.userservice.usermanagement.rbac.category;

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

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "skill_categories")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("skill-category")
@ExportEntity(fileName = "skill_categories", sheetName = "Skill Categories")
@ResourcePermission("SKILL_CATEGORY")
@ResourceMenu(
        title = "Skill Categories",
        group = "RBAC Management",
        icon = "category",
        url = "/skill-categories",
        order = 6,
        permission = "SKILL_CATEGORY_READ"
)
public class SkillCategory extends BaseEntity {

    @ImportField(name = "Name")
    @ExportField(name = "Name")
    @Column(nullable = false, length = 100, unique = true)
    String name;

    @ImportField(name = "Description")
    @ExportField(name = "Description")
    @Column(length = 500)
    String description;

}