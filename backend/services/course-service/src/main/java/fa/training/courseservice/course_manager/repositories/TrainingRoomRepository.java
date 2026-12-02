package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.TrainingRoom;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TrainingRoomRepository extends BaseCrudRepository<TrainingRoom, Long> {
    boolean existsByCode(String code);

    boolean existsByName(String name);

    boolean existsByCodeAndIdNot(String code, Long id);

    boolean existsByNameAndIdNot(String name, Long id);

    Optional<TrainingRoom> findByCode(String code);

    Optional<TrainingRoom> findByCodeIgnoreCase(String code);

    Optional<TrainingRoom> findByNameIgnoreCase(String name);

    List<TrainingRoom> findByIsActiveTrueOrderByDisplayOrderAscNameAsc();
}

