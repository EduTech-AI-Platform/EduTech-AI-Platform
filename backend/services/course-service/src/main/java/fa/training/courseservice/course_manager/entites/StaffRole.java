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
import jakarta.persistence.UniqueConstraint;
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
@Table(
        name = "staff_roles",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_staff_role_code", columnNames = {"code"})
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("staff_role")
@ExportEntity(fileName = "staff_roles", sheetName = "Staff Roles")
@ResourcePermission("STAFF_ROLE")
@ResourceMenu(
        title = "Staff Roles",
        group = "Course Management",
        icon = "user-check",
        url = "/staff-roles",
        order = 11,
        permission = "STAFF_ROLE_READ"
)
public class StaffRole extends BaseEntity {

    public static final String CLASS_ADMIN = "CLASS_ADMIN";
    public static final String TRAINER = "TRAINER";
    public static final String MASTER_TRAINER = "MASTER_TRAINER";
    public static final String PIC = "PIC";

    @Column(unique = true, nullable = false, length = 50)
    @ImportField(name = "Code", required = true)
    @ExportField(name = "Code")
    String code;

    @Column(nullable = false, length = 255)
    @ImportField(name = "Name", required = true)
    @ExportField(name = "Name")
    String name;

    @Column(columnDefinition = "TEXT")
    @ImportField(name = "Description")
    @ExportField(name = "Description")
    String description;
}
