package fa.training.userservice.init;

import fa.training.userservice.usermanagement.department.Department;
import fa.training.userservice.usermanagement.department.DepartmentRepository;
import fa.training.userservice.usermanagement.location.Location;
import fa.training.userservice.usermanagement.location.LocationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Order(0)
@RequiredArgsConstructor
public class DepartmentDataInitializer implements CommandLineRunner {

    private final DepartmentRepository departmentRepository;
    private final LocationRepository locationRepository;

    @Override
    @Transactional
    public void run(String... args) {
        Location hanoi = requiredLocation("HN");
        Location hoChiMinhCity = requiredLocation("HCM");

        Department root = ensureDepartment("FPT-TRAINING", "FPT Training", null, hoChiMinhCity);
        Department training = ensureDepartment("TRAINING", "Training", root, hanoi);
        ensureDepartment("ENGINEERING", "Engineering", training, hanoi);
        ensureDepartment("QUALITY", "Quality Assurance", training, hanoi);
        ensureDepartment("OPERATIONS", "Operations", root, hoChiMinhCity);
    }

    private Location requiredLocation(String code) {
        return locationRepository.findByLocationCode(code)
                .orElseThrow(() -> new IllegalStateException("Location " + code + " was not initialized."));
    }

    private Department ensureDepartment(String code, String name, Department parent, Location location) {
        Department department = departmentRepository.findByCode(code).orElseGet(() ->
                departmentRepository.save(Department.builder()
                        .code(code)
                        .name(name)
                        .description("Mock department for RBAC scope")
                        .parentDepartment(parent)
                        .location(location)
                        .isActive(true)
                        .build())
        );

        // Older seed rows may not have a location yet. Fill only the missing association
        // so an administrator's existing location choice is preserved.
        if (location != null && department.getLocation() == null) {
            department.setLocation(location);
            departmentRepository.save(department);
        }
        return department;
    }
}
