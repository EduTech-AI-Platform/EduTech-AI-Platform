package fa.training.courseservice.course_manager.entites;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.courseservice.base.dataio.exporter.annotation.ExportField;
import fa.training.courseservice.base.dataio.importer.annotation.ImportField;
import fa.training.courseservice.base.dataio.template.annotation.ImportEntity;
import fa.training.courseservice.init.annotation.ResourceMenu;
import fa.training.courseservice.init.annotation.ResourcePermission;
import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "technical_groups")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("technical_group")
@ExportEntity(fileName = "technical_groups", sheetName = "Technical Groups")
@ResourcePermission("TECHNICAL_GROUP")
@ResourceMenu(
        title = "Technical Groups",
        group = "Course Management",
        icon = "folder",
        url = "/technical-groups",
        order = 1,
        permission = "TECHNICAL_GROUP_READ"
)
@AttributeOverride(name = "isActive", column = @Column(name = "active", nullable = false))
public class TechnicalGroup extends BaseEntity {

    @Column(name = "code", unique = true, nullable = false, length = 50)
    @ImportField(name = "Code", required = true)
    @ExportField(name = "Code")
    String code;

    @Column(name = "name", unique = true, nullable = false, length = 255)
    @ImportField(name = "Name", required = true)
    @ExportField(name = "Name")
    String name;
}
