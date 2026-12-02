package fa.training.courseservice.course_manager.services.enrollment;

import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.EnrollmentRequest;
import fa.training.courseservice.course_manager.dtos.responses.EnrollmentDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.EnrollmentSummaryResponse;
import fa.training.courseservice.course_manager.utils.EnrollmentFilter;

import fa.training.courseservice.course_manager.dtos.requests.ClassTransferRequest;
import fa.training.courseservice.course_manager.dtos.requests.EnrollmentStatusChangeRequest;
import fa.training.courseservice.course_manager.dtos.responses.ClassTraineeRosterResponse;
import fa.training.courseservice.course_manager.enums.EnrollmentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface EnrollmentService extends BaseMultiCrudService<
        Long,
        EnrollmentRequest,
        EnrollmentSummaryResponse,
        EnrollmentDetailResponse,
        EnrollmentFilter> {

    Page<ClassTraineeRosterResponse> getClassRoster(Long trainingClassId, EnrollmentStatus status, String search, Pageable pageable);

    EnrollmentDetailResponse changeStatus(Long enrollmentId, EnrollmentStatusChangeRequest req);

    EnrollmentDetailResponse transferClass(Long enrollmentId, ClassTransferRequest req);
}
