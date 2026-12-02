package fa.training.userservice.usermanagement.managedtrainee;

import fa.training.userservice.init.annotation.ResourceMenu;
import fa.training.userservice.init.annotation.ResourcePermission;

/**
 * Marker class: PermissionInitializer creates MY_TRAINEE_READ and AutoMenuInitializer
 * creates the "My Trainees" sidebar entry for instructors.
 */
@ResourcePermission(value = "MY_TRAINEE", actions = {"READ"})
@ResourceMenu(
        title = "My Trainees",
        group = "Teaching",
        icon = "users",
        url = "/my-trainees",
        order = 1,
        permission = ManagedTraineeConstants.MY_TRAINEE_READ
)
public class MyTraineeMenuRegistration {
}
