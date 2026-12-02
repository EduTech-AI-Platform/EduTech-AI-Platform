package fa.training.userservice.usermanagement.location;

import fa.training.userservice.base.crud.domain.BaseEntity;
import fa.training.userservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.userservice.base.dataio.template.annotation.ImportEntity;
import fa.training.userservice.base.dataio.exporter.annotation.ExportField;
import fa.training.userservice.base.dataio.importer.annotation.ImportField;
import fa.training.userservice.init.annotation.ResourceMenu;
import fa.training.userservice.init.annotation.ResourcePermission;
import fa.training.userservice.usermanagement.department.Department;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.util.ArrayList;
import java.util.List;

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "locations")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("location")
@ExportEntity(fileName = "locations", sheetName = "Locations")
@ResourcePermission("LOCATION")
public class Location extends BaseEntity {
    @Column(name = "location_code", nullable = false, unique = true)
    @ImportField(name = "Location Code", required = true)
    @ExportField(name = "Location Code")
    String locationCode;

    @Column(name = "location_name", nullable = false)
    @ImportField(name = "Location Name", required = true)
    @ExportField(name = "Location Name")
    String locationName;

    @Column(name = "address")
    @ImportField(name = "Address")
    @ExportField(name = "Address")
    String address;

    @Builder.Default
    @OneToMany(mappedBy = "location", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    List<Department> departments = new ArrayList<>();
}
