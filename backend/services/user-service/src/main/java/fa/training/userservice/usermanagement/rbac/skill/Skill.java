package fa.training.userservice.usermanagement.rbac.skill;

import fa.training.userservice.base.crud.domain.BaseEntity;
import fa.training.userservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.userservice.base.dataio.exporter.annotation.ExportField;
import fa.training.userservice.base.dataio.importer.annotation.ImportField;
import fa.training.userservice.base.dataio.template.annotation.ImportEntity;
import fa.training.userservice.init.annotation.ResourceMenu;
import fa.training.userservice.init.annotation.ResourcePermission;
import fa.training.userservice.usermanagement.rbac.category.SkillCategory;
import fa.training.userservice.usermanagement.rbac.user.User;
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
@Table(name = "skills")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("skill")
@ExportEntity(fileName = "skills", sheetName = "Skills")
@ResourcePermission("SKILL")
@ResourceMenu(
        title = "Skills",
        group = "RBAC Management",
        icon = "skills",
        url = "/skills",
        order = 4,
        permission = "SKILL_READ"
)
public class Skill extends BaseEntity {

    @Column(unique = true, nullable = false, length = 50)
    @ImportField(name = "Code", required = true)
    @ExportField(name = "Code")
    String code;

    @Column(nullable = false, length = 100)
    @ImportField(name = "Name", required = true)
    @ExportField(name = "Name")
    String name;

    @Builder.Default
    @Column(name = "is_active", nullable = false)
    @ImportField(name = "Is Active")
    @ExportField(name = "Is Active")
    Boolean isActive = true;

    @Builder.Default
    @ManyToMany(mappedBy = "skills", fetch = FetchType.LAZY)
    Set<User> users = new HashSet<>();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    @ImportField(name = "Category", lookupEntity = SkillCategory.class, lookupField = "name")
    @ExportField(
            name = "Category",
            relation = true,
            path = "name"
    )
    SkillCategory category;

    public void setCode(String code) {
        this.code = code != null ? code.trim().toUpperCase() : null;
    }
}