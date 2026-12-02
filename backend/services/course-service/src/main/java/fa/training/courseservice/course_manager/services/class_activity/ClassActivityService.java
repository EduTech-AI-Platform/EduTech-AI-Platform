package fa.training.courseservice.course_manager.services.class_activity;

import fa.training.courseservice.course_manager.dtos.requests.ClassActivityRequest;
import fa.training.courseservice.course_manager.dtos.responses.ClassActivityResponse;
import fa.training.courseservice.course_manager.entites.*;
import fa.training.courseservice.course_manager.enums.*;
import fa.training.courseservice.course_manager.utils.ClassActivityFilter;
import org.springframework.data.domain.*;
import java.util.*;

public interface ClassActivityService {
    Page<ClassActivityResponse> getActivities(Long classId, Set<ClassActivityType> types, int page, int size);
    Page<ClassActivityResponse> getAll(Pageable pageable, String search, ClassActivityFilter filter);
    ClassActivityResponse getById(Long id);
    ClassActivityResponse createComment(Long classId, ClassActivityRequest request);
    ClassActivityResponse updateComment(Long classId, Long id, ClassActivityRequest request);
    void deleteComment(Long classId, Long id);
    void recordHistory(TrainingClass trainingClass, ClassActivityAction action, String content, String reason);
    void recordSystemHistory(TrainingClass trainingClass, ClassActivityAction action, String content, String reason);
    void cleanupByClass(Long classId);
    List<ClassActivity> getForExport(String search, ClassActivityFilter filter);
}
