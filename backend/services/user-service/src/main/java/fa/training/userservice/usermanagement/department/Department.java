package fa.training.userservice.usermanagement.department;

import fa.training.userservice.base.crud.domain.BaseEntity;
import fa.training.userservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.userservice.base.dataio.exporter.annotation.ExportField;
import fa.training.userservice.base.dataio.importer.annotation.ImportField;
import fa.training.userservice.base.dataio.template.annotation.ImportEntity;
import fa.training.userservice.init.annotation.ResourceMenu;
import fa.training.userservice.init.annotation.ResourcePermission;
import fa.training.userservice.usermanagement.location.Location;
import fa.training.userservice.usermanagement.rbac.user.User;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "departments")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("department")
@ExportEntity(fileName = "departments", sheetName = "Departments")
@ResourcePermission("DEPARTMENT")
@ResourceMenu(
        title = "Locations",
        group = "RBAC Management",
        icon = "departments",
        url = "/location-department",
        order = 1,
        permission = "DEPARTMENT_READ"
)
public class Department extends BaseEntity {

    @Column(name = "code", nullable = false, unique = true)
    @ImportField(name = "Department Code", required = true)
    @ExportField(name = "Department Code")
    String code;

    @Column(name = "name", nullable = false)
    @ImportField(name = "Department Name", required = true)
    @ExportField(name = "Department Name")
    String name;

    @Column(name = "description", columnDefinition = "TEXT")
    @ImportField(name = "Description")
    @ExportField(name = "Description")
    String description;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "location_id")
    @ImportField(name = "Location", lookupEntity = Location.class, lookupField = "locationCode")
    @ExportField(name = "Location", relation = true, path = "locationName")
    Location location;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id")
    @ImportField(name = "Parent Department", lookupEntity = Department.class, lookupField = "code")
    @ExportField(name = "Parent Department", relation = true, path = "name")
    Department parentDepartment;

    @Builder.Default
    @OneToMany(mappedBy = "parentDepartment", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    List<Department> subDepartments = new ArrayList<>();

    @Builder.Default
    @OneToMany(mappedBy = "department", fetch = FetchType.LAZY)
    List<User> users = new ArrayList<>();

    @Builder.Default
    @ManyToMany(mappedBy = "departments", fetch = FetchType.LAZY)
    Set<User> members = new HashSet<>();
}
