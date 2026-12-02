package fa.training.userservice.usermanagement.securitysettings;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface SecuritySettingRepository extends BaseCrudRepository<SecuritySetting, Long> {
    Optional<SecuritySetting> findFirstByOrderByIdAsc();
}

