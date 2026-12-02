package fa.training.userservice.usermanagement.department;

import fa.training.userservice.init.annotation.ResourceMenu;

/**
 * Menu registration for Department Members management in RBAC Management group.
 * Placed at order = 2 (directly below Location & Department and above Users).
 */
@ResourceMenu(
        title = "Departments",
        group = "RBAC Management",
        icon = "network",
        url = "/department-users",
        order = 2,
        permission = "DEPARTMENT_READ"
)
public class DepartmentUserMenuRegistration {
}
