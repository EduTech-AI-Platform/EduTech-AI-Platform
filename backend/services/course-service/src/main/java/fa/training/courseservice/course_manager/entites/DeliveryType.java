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
@Table(name = "delivery_types")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("delivery_type")
@ExportEntity(fileName = "delivery_types", sheetName = "Delivery Types")
@ResourcePermission("DELIVERY_TYPE")
@ResourceMenu(
        title = "Delivery Types",
        group = "Course Management",
        icon = "clipboard-list",
        url = "/delivery-types",
        order = 4,
        permission = "DELIVERY_TYPE_READ"
)
public class DeliveryType extends BaseEntity {

    @Column(unique = true, nullable = false, length = 50)
    @ImportField(name = "Code", required = true)
    @ExportField(name = "Code")
    String code;

    @Column(unique = true, nullable = false, length = 255)
    @ImportField(name = "Name", required = true)
    @ExportField(name = "Name")
    String name;

    @Column(columnDefinition = "TEXT")
    @ImportField(name = "Description")
    @ExportField(name = "Description")
    String description;
}
