package fa.training.userservice.usermanagement.passwordpolicy;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface PasswordPolicyRepository extends BaseCrudRepository<PasswordPolicy, Long> {

    Optional<PasswordPolicy> findFirstByIsActiveTrueOrderByIdAsc();
}
