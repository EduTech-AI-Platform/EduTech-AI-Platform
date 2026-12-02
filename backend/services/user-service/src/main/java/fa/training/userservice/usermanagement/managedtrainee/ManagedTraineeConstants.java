package fa.training.userservice.usermanagement.managedtrainee;


import fa.training.userservice.usermanagement.managedtrainee.enums.ClassStatus;
import fa.training.userservice.usermanagement.managedtrainee.enums.EnrollmentStatus;

import java.util.List;

/**
 * Shared rules for the "which trainees does an instructor manage" feature.
 * <p>
 * An instructor manages a trainee when the instructor is assigned to the trainee's class
 * (course_manager {@code ClassStaff}) with one of {@link #MANAGING_ROLE_CODES}.
 */
public final class ManagedTraineeConstants {

    public static final String MY_TRAINEE_READ = "MY_TRAINEE_READ";
    public static final String INSTRUCTOR_TRAINEE_READ = "INSTRUCTOR_TRAINEE_READ";

    public static final List<String> MANAGING_ROLE_CODES =
            List.of("TRAINER", "MASTER_TRAINER");

    public static final List<ClassStatus> DEFAULT_CLASS_STATUSES = List.of(ClassStatus.ONGOING);

    public static final List<EnrollmentStatus> DEFAULT_ENROLLMENT_STATUSES =
            List.of(EnrollmentStatus.ACTIVE, EnrollmentStatus.ENROLLED);

    private ManagedTraineeConstants() {
    }
}
