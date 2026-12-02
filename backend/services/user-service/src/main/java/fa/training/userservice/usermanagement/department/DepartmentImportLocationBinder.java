package fa.training.userservice.usermanagement.department;

import fa.training.userservice.exception.ResourceNotFoundException;
import fa.training.userservice.usermanagement.location.Location;
import fa.training.userservice.usermanagement.location.LocationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Objects;
import java.util.function.Consumer;

/**
 * Puts every imported department into the location chosen on the Location & Department page.
 * A blank Location column takes the chosen location; a different location code rejects the row.
 */
@Component
@RequiredArgsConstructor
public class DepartmentImportLocationBinder {

    private final LocationRepository locationRepository;

    public Consumer<Department> bindTo(Long locationId, Consumer<Department> next) {
        Location target = locationRepository.findById(locationId)
                .orElseThrow(() -> new ResourceNotFoundException("Location", "id", locationId));

        return department -> {
            Location current = department.getLocation();
            if (current == null) {
                department.setLocation(target);
            } else if (!Objects.equals(current.getId(), target.getId())) {
                throw new IllegalArgumentException(String.format(
                        "Location '%s' does not match the selected location '%s'. Leave it blank or use '%s'.",
                        current.getLocationCode(), target.getLocationCode(), target.getLocationCode()));
            }
            next.accept(department);
        };
    }
}
