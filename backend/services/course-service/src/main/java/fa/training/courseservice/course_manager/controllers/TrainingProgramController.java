package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.base.BaseMultiCrudDataIoController;
import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.TrainingProgramRequest;
import fa.training.courseservice.course_manager.dtos.responses.TrainingProgramDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingProgramSummaryResponse;
import fa.training.courseservice.course_manager.entites.TrainingProgram;
import fa.training.courseservice.course_manager.enums.ProgramStatus;
import fa.training.courseservice.course_manager.repositories.TrainingProgramRepository;
import fa.training.courseservice.course_manager.services.training_program.TrainingProgramService;
import fa.training.courseservice.course_manager.utils.TrainingProgramFilter;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import fa.training.courseservice.base.crud.dto.OnUpdate;
import jakarta.validation.groups.Default;
import org.springframework.validation.annotation.Validated;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/training-programs")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Training Program", description = "APIs for managing training programs")
public class TrainingProgramController
        extends BaseMultiCrudDataIoController<
        TrainingProgram,
        Long,
        TrainingProgramRequest,
        TrainingProgramSummaryResponse,
        TrainingProgramDetailResponse,
        TrainingProgramFilter> {

    TrainingProgramService trainingProgramService;
    TrainingProgramRepository trainingProgramRepository;

    @Override
    protected BaseCrudRepository<TrainingProgram, Long> getRepository() {
        return trainingProgramRepository;
    }

    @Override
    protected Class<TrainingProgram> getEntityClass() {
        return TrainingProgram.class;
    }

    @Override
    protected BaseMultiCrudService<Long, TrainingProgramRequest, TrainingProgramSummaryResponse, TrainingProgramDetailResponse, TrainingProgramFilter> getService() {
        return trainingProgramService;
    }

    @GetMapping("/by-status")
    @Operation(summary = "Get list of training programs by status")
    public ResponseEntity<List<TrainingProgramSummaryResponse>> getProgramsByStatus(
            @RequestParam ProgramStatus status
    ) {
        return ResponseEntity.ok(trainingProgramService.getProgramsByStatus(status));
    }

    @GetMapping("/by-status/page")
    @Operation(summary = "Get paginated training programs by status")
    public ResponseEntity<Page<TrainingProgramSummaryResponse>> getProgramsByStatusPage(
            @RequestParam ProgramStatus status,
            @PageableDefault Pageable pageable
    ) {
        return ResponseEntity.ok(trainingProgramService.getProgramsByStatus(status, pageable));
    }

    @PostMapping("/{id}/clone")
    @Operation(summary = "Clone an existing training program to create a new version")
    public ResponseEntity<TrainingProgramDetailResponse> cloneProgram(
            @PathVariable Long id,
            @RequestParam String newVersion
    ) {
        return ResponseEntity.ok(trainingProgramService.cloneProgram(id, newVersion));
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Change status of a training program (validates that program has topics and all topics are ACTIVE when transitioning to ACTIVE)")
    public ResponseEntity<TrainingProgramDetailResponse> changeStatus(
            @PathVariable Long id,
            @RequestParam ProgramStatus status
    ) {
        return ResponseEntity.ok(trainingProgramService.changeStatus(id, status));
    }

    @Override
    @PutMapping("/{id}")
    @Operation(summary = "Update an existing training program")
    public ResponseEntity<TrainingProgramDetailResponse> update(
            @PathVariable Long id,
            @Validated({OnUpdate.class, Default.class}) @RequestBody TrainingProgramRequest request
    ) {
        return super.update(id, request);
    }
}
