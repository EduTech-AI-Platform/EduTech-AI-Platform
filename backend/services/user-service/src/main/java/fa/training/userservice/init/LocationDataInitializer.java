package fa.training.userservice.init;

import fa.training.userservice.usermanagement.location.Location;
import fa.training.userservice.usermanagement.location.LocationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Order(-1)
@RequiredArgsConstructor
public class LocationDataInitializer implements CommandLineRunner {

    private final LocationRepository locationRepository;

    @Override
    @Transactional
    public void run(String... args) {
        ensureLocation(
                "HN",
                "Ha Noi",
                "Cau Giay, Hanoi"
        );
        ensureLocation(
                "HCM",
                "Ho Chi Minh City",
                "District 9, Ho Chi Minh City"
        );
        ensureLocation(
                "DN",
                "Da Nang",
                "Ngu Hanh Son, Da Nang"
        );
    }

    private Location ensureLocation(String code, String name, String address) {
        return locationRepository.findByLocationCode(code).orElseGet(() ->
                locationRepository.save(Location.builder()
                        .locationCode(code)
                        .locationName(name)
                        .address(address)
                        .isActive(true)
                        .build())
        );
    }
}
