package fa.training.courseservice.course_manager.services.training_class;

import fa.training.courseservice.base.dataio.importer.result.ImportResult;
import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.ClassStaffRequest;
import fa.training.courseservice.course_manager.dtos.requests.TrainingClassRequest;
import fa.training.courseservice.course_manager.dtos.responses.ClassStaffResponse;
import fa.training.courseservice.course_manager.dtos.responses.TraineeTrainingHistoryResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingClassDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingClassSummaryResponse;
import fa.training.courseservice.course_manager.entites.TrainingClass;
import fa.training.courseservice.course_manager.enums.ClassStatus;
import fa.training.courseservice.course_manager.utils.TrainingClassFilter;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

public interface TrainingClassService extends BaseMultiCrudService<
        Long,
        TrainingClassRequest,
        TrainingClassSummaryResponse,
        TrainingClassDetailResponse,
        TrainingClassFilter> {

    /**
     * Allows editing DRAFT and ONGOING classes.
     */
    void assertEditable(TrainingClass trainingClass);

    TrainingClassDetailResponse changeStatus(Long id, ClassStatus status);

    List<ClassStaffResponse> getClassStaffs(Long trainingClassId);

    ClassStaffResponse assignStaff(Long trainingClassId, ClassStaffRequest request);

    void removeStaff(Long trainingClassId, Long staffId);

    void validateStaffRole(Long userId, Long roleId);

    List<TraineeTrainingHistoryResponse> getClassesByTrainee(Long traineeId);

    void exportClassTrainees(Long classId, HttpServletResponse response) throws IOException;

    ImportResult importClassTrainees(Long classId, MultipartFile file);

    void downloadTraineeTemplate(HttpServletResponse response) throws IOException;
}
