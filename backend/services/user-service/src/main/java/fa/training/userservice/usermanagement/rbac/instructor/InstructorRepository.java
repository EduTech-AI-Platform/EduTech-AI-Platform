package fa.training.userservice.usermanagement.rbac.instructor;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface InstructorRepository extends BaseCrudRepository<Instructor, Long> {

    Optional<Instructor> findByUserCode(String userCode);

    boolean existsByUserCode(String userCode);

    default Optional<Instructor> findByInstructorCode(String instructorCode) {
        return findByUserCode(instructorCode);
    }

    default boolean existsByInstructorCode(String instructorCode) {
        return existsByUserCode(instructorCode);
    }

    default Optional<Instructor> findByUserId(Long userId) {
        return findById(userId);
    }

    default boolean existsByUserId(Long userId) {
        return existsById(userId);
    }

    Optional<Instructor> findByEmail(String email);

    boolean existsByEmail(String email);
}
