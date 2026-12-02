package fa.training.userservice.usermanagement.managedtrainee;

import fa.training.userservice.init.annotation.ResourceMenu;
import fa.training.userservice.init.annotation.ResourcePermission;

/**
 * Marker class: PermissionInitializer creates INSTRUCTOR_TRAINEE_READ and AutoMenuInitializer
 * creates the "Instructor Trainees" sidebar entry for administrators/managers.
 */
@ResourcePermission(value = "INSTRUCTOR_TRAINEE", actions = {"READ"})
@ResourceMenu(
        title = "Instructor Trainees",
        group = "RBAC Management",
        icon = "users",
        url = "/instructor-trainees",
        order = 10,
        permission = ManagedTraineeConstants.INSTRUCTOR_TRAINEE_READ
)
public class InstructorTraineeMenuRegistration {
}
