package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.dto.OnCreate;
import fa.training.courseservice.base.crud.dto.OnUpdate;
import fa.training.courseservice.base.dataio.common.FileFormat;
import fa.training.courseservice.base.dataio.importer.result.ImportResult;
import fa.training.courseservice.course_manager.base.BaseMultiCrudDataIoController;
import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.ClassTransferRequest;
import fa.training.courseservice.course_manager.dtos.requests.EnrollmentRequest;
import fa.training.courseservice.course_manager.dtos.requests.EnrollmentStatusChangeRequest;
import fa.training.courseservice.course_manager.dtos.responses.ClassTraineeRosterResponse;
import fa.training.courseservice.course_manager.dtos.responses.EnrollmentDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.EnrollmentSummaryResponse;
import fa.training.courseservice.course_manager.entites.Enrollment;
import fa.training.courseservice.course_manager.enums.EnrollmentStatus;
import fa.training.courseservice.course_manager.repositories.EnrollmentRepository;
import fa.training.courseservice.course_manager.services.enrollment.EnrollmentService;
import fa.training.courseservice.course_manager.services.security.ClassSecurityService;
import fa.training.courseservice.course_manager.utils.EnrollmentFilter;
import io.swagger.v3.oas.annotations.Operation;
import fa.training.courseservice.exception.BadRequestException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/enrollment")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Enrollment", description = "APIs for managing class enrollments")
public class EnrollmentController
        extends BaseMultiCrudDataIoController<
                Enrollment,
                Long,
                EnrollmentRequest,
                EnrollmentSummaryResponse,
                EnrollmentDetailResponse,
                EnrollmentFilter> {

    EnrollmentService enrollmentService;
    EnrollmentRepository enrollmentRepository;
    ClassSecurityService classSecurityService;

    @GetMapping("/roster")
    @Operation(summary = "Get class trainee roster", description = "Retrieves paginated list of trainees in a class with full S016 fields")
    public ResponseEntity<Page<ClassTraineeRosterResponse>> getClassRoster(
            @RequestParam Long trainingClassId,
            @RequestParam(required = false) EnrollmentStatus status,
            @RequestParam(required = false) String search,
            @PageableDefault Pageable pageable
    ) {
        classSecurityService.assertCanViewClass(trainingClassId);
        return ResponseEntity.ok(enrollmentService.getClassRoster(trainingClassId, status, search, pageable));
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Change enrollment status", description = "Updates enrollment status with reason and ended date according to state machine")
    public ResponseEntity<EnrollmentDetailResponse> changeStatus(
            @PathVariable Long id,
            @Valid @RequestBody EnrollmentStatusChangeRequest request
    ) {
        classSecurityService.assertCanManageClass(classSecurityService.resolveClassIdByEnrollmentId(id));
        return ResponseEntity.ok(enrollmentService.changeStatus(id, request));
    }

    @PostMapping("/{id}/transfer")
    @Operation(summary = "Transfer trainee to another class", description = "Closes current enrollment with TRANSFERRED status and enrolls into target class")
    public ResponseEntity<EnrollmentDetailResponse> transferClass(
            @PathVariable Long id,
            @Valid @RequestBody ClassTransferRequest request
    ) {
        Long sourceClassId = classSecurityService.resolveClassIdByEnrollmentId(id);
        classSecurityService.assertCanManageClass(sourceClassId);
        classSecurityService.assertCanManageClass(request.getTargetClassId());
        return ResponseEntity.ok(enrollmentService.transferClass(id, request));
    }

    @Override
    @GetMapping("/{id}")
    public ResponseEntity<EnrollmentDetailResponse> getById(@PathVariable Long id) {
        classSecurityService.assertCanViewClass(classSecurityService.resolveClassIdByEnrollmentId(id));
        return super.getById(id);
    }

    @Override
    @PostMapping
    public ResponseEntity<EnrollmentDetailResponse> create(@Validated(OnCreate.class) @RequestBody EnrollmentRequest request) {
        classSecurityService.assertCanManageClass(request.getTrainingClassId());
        return super.create(request);
    }

    @Override
    @PutMapping("/{id}")
    public ResponseEntity<EnrollmentDetailResponse> update(@PathVariable Long id, @Validated(OnUpdate.class) @RequestBody EnrollmentRequest request) {
        Long oldClassId = classSecurityService.resolveClassIdByEnrollmentId(id);
        classSecurityService.assertCanManageClass(oldClassId);
        if (request.getTrainingClassId() != null && !request.getTrainingClassId().equals(oldClassId)) {
            classSecurityService.assertCanManageClass(request.getTrainingClassId());
        }
        return super.update(id, request);
    }

    @Override
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        classSecurityService.assertCanManageClass(classSecurityService.resolveClassIdByEnrollmentId(id));
        return super.delete(id);
    }

    @Override
    @GetMapping("/export")
    public void exportFile(@RequestParam(defaultValue = "EXCEL") FileFormat format, HttpServletResponse response) {
        throw new BadRequestException("Global enrollment export is not supported. Use class-specific export on Class Details page.");
    }

    @Override
    protected boolean supportsImportPreview() {
        return false;
    }

    @Override
    @PostMapping(value = "/import", consumes = "multipart/form-data")
    public ImportResult importFile(@RequestParam("file") MultipartFile file) {
        throw new BadRequestException("Global enrollment import is not supported. Use class-specific import on Class Details page.");
    }

    @Override
    protected BaseCrudRepository<Enrollment, Long> getRepository() {
        return enrollmentRepository;
    }

    @Override
    protected Class<Enrollment> getEntityClass() {
        return Enrollment.class;
    }

    @Override
    protected BaseMultiCrudService<Long, EnrollmentRequest, EnrollmentSummaryResponse, EnrollmentDetailResponse, EnrollmentFilter> getService() {
        return enrollmentService;
    }
}
