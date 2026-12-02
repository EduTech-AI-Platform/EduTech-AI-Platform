package fa.training.userservice.usermanagement.rbac.trainee;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface TraineeRepository extends BaseCrudRepository<Trainee, Long> {

    Optional<Trainee> findByUserCode(String userCode);

    boolean existsByUserCode(String userCode);

    default Optional<Trainee> findByTraineeCode(String traineeCode) {
        return findByUserCode(traineeCode);
    }

    default boolean existsByTraineeCode(String traineeCode) {
        return existsByUserCode(traineeCode);
    }

    default Optional<Trainee> findByUserId(Long userId) {
        return findById(userId);
    }

    default boolean existsByUserId(Long userId) {
        return existsById(userId);
    }

    Optional<Trainee> findByEmail(String email);

    boolean existsByEmail(String email);
}
