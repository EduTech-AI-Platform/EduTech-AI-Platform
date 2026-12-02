package fa.training.courseservice.course_manager.services.training_program;

import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.TrainingProgramRequest;
import fa.training.courseservice.course_manager.dtos.responses.TrainingProgramDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingProgramSummaryResponse;
import fa.training.courseservice.course_manager.enums.ProgramStatus;
import fa.training.courseservice.course_manager.utils.TrainingProgramFilter;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface TrainingProgramService extends BaseMultiCrudService<
        Long,
        TrainingProgramRequest,
        TrainingProgramSummaryResponse,
        TrainingProgramDetailResponse,
        TrainingProgramFilter> {

    List<TrainingProgramSummaryResponse> getProgramsByStatus(ProgramStatus status);

    Page<TrainingProgramSummaryResponse> getProgramsByStatus(ProgramStatus status, Pageable pageable);

    TrainingProgramDetailResponse cloneProgram(Long sourceId, String newVersion);

    TrainingProgramDetailResponse changeStatus(Long id, ProgramStatus status);
}
