package fa.training.userservice.usermanagement.managedtrainee;

import fa.training.userservice.usermanagement.managedtrainee.enums.ClassStatus;
import fa.training.userservice.usermanagement.managedtrainee.enums.EnrollmentStatus;
import fa.training.userservice.usermanagement.managedtrainee.dto.InstructorOptionResponse;
import fa.training.userservice.usermanagement.managedtrainee.dto.ManagedTraineeResponse;
import fa.training.userservice.usermanagement.managedtrainee.dto.TeachingClassResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.Collection;
import java.util.List;

/**
 * "Which trainees does an instructor manage?"
 * <p>
 * Empty / null status filters fall back to {@link ManagedTraineeConstants#DEFAULT_CLASS_STATUSES}
 * and {@link ManagedTraineeConstants#DEFAULT_ENROLLMENT_STATUSES}.
 */
public interface ManagedTraineeService {

    // ---- Instructor views own trainees (MY_TRAINEE_READ) ----

    List<TeachingClassResponse> getMyTeachingClasses(Long currentUserId, Collection<ClassStatus> classStatuses);

    Page<ManagedTraineeResponse> getMyClassTrainees(Long currentUserId, Long classId,
                                                    Collection<EnrollmentStatus> enrollmentStatuses,
                                                    String search, Pageable pageable);

    List<ManagedTraineeResponse> getMyClassTraineesForExport(Long currentUserId, Long classId,
                                                             Collection<EnrollmentStatus> enrollmentStatuses,
                                                             String search);

    // ---- Admin / manager views another instructor's trainees (INSTRUCTOR_TRAINEE_READ) ----

    Page<InstructorOptionResponse> searchInstructors(String search, Pageable pageable);

    List<TeachingClassResponse> getInstructorTeachingClasses(Long instructorUserId,
                                                             Collection<ClassStatus> classStatuses);

    Page<ManagedTraineeResponse> getInstructorClassTrainees(Long instructorUserId, Long classId,
                                                            Collection<EnrollmentStatus> enrollmentStatuses,
                                                            String search, Pageable pageable);

    List<ManagedTraineeResponse> getInstructorClassTraineesForExport(Long instructorUserId, Long classId,
                                                                     Collection<EnrollmentStatus> enrollmentStatuses,
                                                                     String search);
}
