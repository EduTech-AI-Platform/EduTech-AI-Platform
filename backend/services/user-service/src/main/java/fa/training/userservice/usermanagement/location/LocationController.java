package fa.training.userservice.usermanagement.location;

import fa.training.userservice.base.crud.controller.BaseCrudDataIoController;
import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import fa.training.userservice.base.crud.service.BaseCrudService;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/locations")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Location", description = "APIs for managing locations")
public class LocationController
        extends BaseCrudDataIoController<Location, Long, LocationDTO, LocationFilter> {

    LocationService locationService;
    LocationRepository locationRepository;

    @Override
    protected BaseCrudService<Long, LocationDTO, LocationFilter> getService() {
        return locationService;
    }

    @Override
    protected BaseCrudRepository<Location, Long> getRepository() {
        return locationRepository;
    }

    @Override
    protected Class<Location> getEntityClass() {
        return Location.class;
    }
}
