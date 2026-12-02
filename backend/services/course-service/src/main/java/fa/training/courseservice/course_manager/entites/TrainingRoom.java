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
@Table(name = "training_rooms")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("training_room")
@ExportEntity(fileName = "training_rooms", sheetName = "Training Rooms")
@ResourcePermission("TRAINING_ROOM")
@ResourceMenu(
        title = "Training Rooms",
        group = "Course Management",
        icon = "door-open",
        url = "/training-rooms",
        order = 7,
        permission = "TRAINING_ROOM_READ"
)
public class TrainingRoom extends BaseEntity {

    @Column(unique = true, nullable = false, length = 50)
    @ImportField(name = "Code", required = true)
    @ExportField(name = "Code")
    String code;

    @Column(unique = true, nullable = false, length = 255)
    @ImportField(name = "Name", required = true)
    @ExportField(name = "Name")
    String name;

    @Column
    @ImportField(name = "Capacity")
    @ExportField(name = "Capacity")
    Integer capacity;

    @Column(length = 255)
    @ImportField(name = "Building")
    @ExportField(name = "Building")
    String building;

    @Column(name = "is_active", nullable = false)
    @Builder.Default
    @ImportField(name = "Status")
    @ExportField(name = "Status")
    Boolean isActive = true;

    @Column(name = "display_order", nullable = false)
    @Builder.Default
    @ImportField(name = "Display Order")
    @ExportField(name = "Display Order")
    Integer displayOrder = 0;

    @Column(columnDefinition = "TEXT")
    @ImportField(name = "Description")
    @ExportField(name = "Description")
    String description;
}

