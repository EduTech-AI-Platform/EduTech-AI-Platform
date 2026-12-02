package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.dto.OnCreate;
import fa.training.courseservice.base.crud.dto.OnUpdate;
import fa.training.courseservice.base.dataio.common.FileFormat;
import fa.training.courseservice.base.dataio.importer.result.ImportResult;
import fa.training.courseservice.course_manager.base.BaseMultiCrudDataIoController;
import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.ClassStaffRequest;
import fa.training.courseservice.course_manager.dtos.requests.TrainingClassRequest;
import fa.training.courseservice.course_manager.dtos.responses.ClassStaffResponse;
import fa.training.courseservice.course_manager.dtos.responses.TraineeTrainingHistoryResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingClassDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingClassSummaryResponse;
import fa.training.courseservice.course_manager.entites.TrainingClass;
import fa.training.courseservice.course_manager.enums.ClassStatus;
import fa.training.courseservice.course_manager.repositories.TrainingClassRepository;
import fa.training.courseservice.course_manager.services.training_class.TrainingClassService;
import fa.training.courseservice.course_manager.services.security.ClassSecurityService;
import fa.training.courseservice.course_manager.utils.TrainingClassFilter;
import fa.training.courseservice.exception.BadRequestException;
import fa.training.courseservice.exception.error.ErrorResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/training-classes")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Training Class", description = "APIs for managing training classes")
public class TrainingClassController extends BaseMultiCrudDataIoController<
        TrainingClass, Long, TrainingClassRequest, TrainingClassSummaryResponse,
        TrainingClassDetailResponse, TrainingClassFilter> {

    TrainingClassService trainingClassService;
    TrainingClassRepository trainingClassRepository;
    ClassSecurityService classSecurityService;

    @Autowired
    public TrainingClassController(TrainingClassService trainingClassService, TrainingClassRepository trainingClassRepository, ClassSecurityService classSecurityService) {
        this.trainingClassService = trainingClassService;
        this.trainingClassRepository = trainingClassRepository;
        this.classSecurityService = classSecurityService;
    }

    public TrainingClassController(TrainingClassService trainingClassService, TrainingClassRepository trainingClassRepository) {
        this(trainingClassService, trainingClassRepository, null);
    }

    @Override
    protected BaseCrudRepository<TrainingClass, Long> getRepository() {
        return trainingClassRepository;
    }

    @Override
    protected Class<TrainingClass> getEntityClass() {
        return TrainingClass.class;
    }

    @Override
    protected BaseMultiCrudService<Long, TrainingClassRequest, TrainingClassSummaryResponse, TrainingClassDetailResponse, TrainingClassFilter> getService() {
        return trainingClassService;
    }

    @Override
    @GetMapping("/{id}")
    public ResponseEntity<TrainingClassDetailResponse> getById(@PathVariable Long id) {
        classSecurityService.assertCanViewClass(id);
        return super.getById(id);
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Change class status using allowed transitions")
    public ResponseEntity<TrainingClassDetailResponse> changeStatus(
            @PathVariable Long id, @RequestParam ClassStatus status) {
        if (classSecurityService != null) {
            classSecurityService.assertCanChangeClassStatus(id);
        }
        return ResponseEntity.ok(trainingClassService.changeStatus(id, status));
    }

    @GetMapping("/{id}/staffs")
    @Operation(summary = "Get list of staff assigned to a training class")
    public ResponseEntity<List<ClassStaffResponse>> getClassStaffs(@PathVariable Long id) {
        if (classSecurityService != null) {
            classSecurityService.assertCanViewClass(id);
        }
        return ResponseEntity.ok(trainingClassService.getClassStaffs(id));
    }

    @PostMapping("/{id}/staffs")
    @Operation(summary = "Assign a user with a staff role to a training class")
    public ResponseEntity<ClassStaffResponse> assignStaff(
            @PathVariable Long id,
            @Valid @RequestBody ClassStaffRequest request) {
        if (classSecurityService != null) {
            classSecurityService.assertCanManageClass(id);
        }
        return ResponseEntity.ok(trainingClassService.assignStaff(id, request));
    }

    @DeleteMapping("/{id}/staffs/{staffId}")
    @Operation(summary = "Remove a staff assignment from a training class")
    public ResponseEntity<Void> removeStaff(
            @PathVariable Long id,
            @PathVariable Long staffId) {
        if (classSecurityService != null) {
            classSecurityService.assertCanManageClass(id);
        }
        trainingClassService.removeStaff(id, staffId);
        return ResponseEntity.noContent().build();
    }

    @Override @PostMapping
    public ResponseEntity<TrainingClassDetailResponse> create(
            @Validated(OnCreate.class)
            @RequestBody TrainingClassRequest request) {
        return ResponseEntity.ok(trainingClassService.create(request));
    }

    @Override @PutMapping("/{id}")
    public ResponseEntity<TrainingClassDetailResponse> update(@PathVariable Long id,
            @Validated(OnUpdate.class)
            @RequestBody TrainingClassRequest request) {
        if (classSecurityService != null) {
            classSecurityService.assertCanManageClass(id);
        }
        return ResponseEntity.ok(trainingClassService.update(id, request));
    }

    @GetMapping({"/by-trainee/{traineeId}", "/trainee/{traineeId}"})
    @Operation(summary = "Get all classes attended by a trainee", description = "Retrieves class training history for a trainee")
    public ResponseEntity<List<TraineeTrainingHistoryResponse>> getClassesByTrainee(@PathVariable Long traineeId) {
        return ResponseEntity.ok(trainingClassService.getClassesByTrainee(traineeId));
    }

    @GetMapping("/{id}/trainees/export")
    @Operation(summary = "Export class trainees", description = "Exports trainees enrolled in this specific class to Excel format")
    public void exportClassTrainees(
            @PathVariable Long id,
            HttpServletResponse response
    ) throws IOException {
        trainingClassService.exportClassTrainees(id, response);
    }

    @PostMapping(value = "/{id}/trainees/import", consumes = "multipart/form-data")
    @Operation(summary = "Import trainees into class", description = "Imports trainees into this class from Excel/CSV file")
    public ResponseEntity<ImportResult> importClassTrainees(
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file
    ) {
        return ResponseEntity.ok(trainingClassService.importClassTrainees(id, file));
    }

    @GetMapping("/trainees/template")
    @Operation(summary = "Download trainee import template", description = "Downloads sample Excel template for importing trainees")
    public void downloadTraineeTemplate(HttpServletResponse response) throws IOException {
        trainingClassService.downloadTraineeTemplate(response);
    }

    @Override @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        if (classSecurityService != null) {
            classSecurityService.assertCanManageClass(id);
        }
        trainingClassService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @Override
    @GetMapping("/export")
    public void exportFile(@RequestParam(defaultValue = "EXCEL") FileFormat format,
            HttpServletResponse response) throws IOException {
        super.exportFile(format, response);
    }

    @Override
    protected boolean supportsImportPreview() {
        return false;
    }

    @Override
    @PostMapping(value = "/import", consumes = "multipart/form-data")
    public ImportResult importFile(@RequestParam("file") MultipartFile file) {
        throw new BadRequestException("Training class import is not supported");
    }

    @ExceptionHandler({MethodArgumentTypeMismatchException.class,
            MissingServletRequestParameterException.class, HttpMessageNotReadableException.class})
    public ResponseEntity<ErrorResponse> handleInvalidRequest(Exception exception) {
        return ResponseEntity.badRequest().body(
                new ErrorResponse(400, "Invalid request parameter or JSON body", LocalDateTime.now()));
    }
}
