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
import jakarta.persistence.GeneratedValue;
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
@Table(name = "academy_brand")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("academy_brand")
@ExportEntity(fileName = "academy_brand", sheetName = "Academy Brand")
@ResourcePermission("ACADEMY_BRAND")
@ResourceMenu(
        title = "Academy Brand",
        group = "Course Management",
        icon = "clipboard-list",
        url = "/academy-brand",
        order = 3,
        permission = "ACADEMY_BRAND_READ"
)

public class AcademyBrand extends BaseEntity {

    @Column(unique = true, nullable = false, length = 50)
    @ImportField(name = "Code", required = true )
    @ExportField(name = "Code")
    String code;

    @Column(unique = true, nullable = false, length = 255)
    @ImportField(name = "Name", required = true)
    @ExportField(name = "Name")
    String name;
}
