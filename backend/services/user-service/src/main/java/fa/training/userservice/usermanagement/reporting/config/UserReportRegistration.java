package fa.training.userservice.usermanagement.reporting.config;

import fa.training.userservice.init.annotation.ResourceMenu;
import fa.training.userservice.init.annotation.ResourcePermission;

@ResourcePermission(value = "USER_REPORT", actions = {"READ", "EXPORT"})
@ResourceMenu(title = "User Reports", group = "RBAC Management", icon = "audits",
        url = "/user-reports", order = 10, permission = "USER_REPORT_READ")
public class UserReportRegistration {}
