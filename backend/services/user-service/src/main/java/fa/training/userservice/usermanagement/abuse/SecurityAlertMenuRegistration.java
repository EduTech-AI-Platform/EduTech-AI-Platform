package fa.training.userservice.usermanagement.abuse;

import fa.training.userservice.init.annotation.ResourceMenu;

/**
 * Menu registration for Centralized Security & Abuse Management in RBAC Management group.
 */
@ResourceMenu(
        title = "Security Alerts",
        group = "RBAC Management",
        icon = "shield-alert",
        url = "/security-alerts",
        order = 8,
        permission = "SECURITY_ALERT_READ"
)
public class SecurityAlertMenuRegistration {
}
