package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.entites.TrainingProgram;
import fa.training.courseservice.course_manager.enums.ProgramStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TrainingProgramRepository extends BaseCrudRepository<TrainingProgram, Long> {
    boolean existsByCodeAndVersion(String code, String version);
    boolean existsByCodeAndVersionAndIdNot(String code, String version, Long id);
    List<TrainingProgram> findByStatusAndIsActiveTrue(ProgramStatus status);
    Page<TrainingProgram> findByStatusAndIsActiveTrue(ProgramStatus status, Pageable pageable);
}
