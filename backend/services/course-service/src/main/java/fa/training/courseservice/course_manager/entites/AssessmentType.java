package fa.training.courseservice.course_manager.entites;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.courseservice.base.dataio.exporter.annotation.ExportField;
import fa.training.courseservice.base.dataio.importer.annotation.ImportField;
import fa.training.courseservice.base.dataio.template.annotation.ImportEntity;
import fa.training.courseservice.init.annotation.ResourceMenu;
import fa.training.courseservice.init.annotation.ResourcePermission;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.*;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "assessment_types")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("assessment_type")
@ExportEntity(fileName = "assessment_types", sheetName = "Assessment Types")
@ResourcePermission("ASSESSMENT_TYPE")
@ResourceMenu(
        title = "Assessment Types",
        group = "Course Management",
        icon = "clipboard-list",
        url = "/assessment-types",
        order = 2,
        permission = "ASSESSMENT_TYPE_READ"
)
public class AssessmentType extends BaseEntity {

    @Column(unique = true, nullable = false, length = 50)
    @ImportField(name = "Code", required = true)
    @ExportField(name = "Code")
    String code;

    @Column(unique = true, nullable = false, length = 255)
    @ImportField(name = "Name", required = true)
    @ExportField(name = "Name")
    String name;

    @Column(name = "display_order", nullable = false)
    @ImportField(name = "Display Order", required = true)
    @ExportField(name = "Display Order")
    Integer displayOrder;
}
