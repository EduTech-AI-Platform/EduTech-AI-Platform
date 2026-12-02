package fa.training.userservice.usermanagement.location;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.service.BaseCrudServiceImpl;
import fa.training.userservice.base.crud.validation.ValidationContext;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class LocationServiceImpl
        extends BaseCrudServiceImpl<Location, Long, LocationDTO, LocationFilter>
        implements LocationService {

    LocationMapper locationMapper;
    LocationRepository locationRepository;

    @Override
    protected BaseCrudRepository<Location, Long> getRepository() {
        return locationRepository;
    }

    @Override
    protected BaseCrudMapper<Location, LocationDTO> getMapper() {
        return locationMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"locationCode", "locationName", "address"};
    }

    @Override
    protected void beforeCreate(Location location, LocationDTO request, ValidationContext ctx) {
        if (locationRepository.existsByLocationCode(request.getLocationCode())) {
            ctx.add("locationCode", "Location code already exists");
        }
    }

    @Override
    protected void beforeUpdate(Location location, LocationDTO request, ValidationContext ctx) {
        if (request.getLocationCode() != null &&
                !request.getLocationCode().equals(location.getLocationCode()) &&
                locationRepository.existsByLocationCode(request.getLocationCode())) {
            ctx.add("locationCode", "Location code already exists");
        }
    }
}
