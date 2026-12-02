package fa.training.userservice.system.dashboard;

import fa.training.userservice.usermanagement.rbac.authorization.PermissionAuthorizationService;
import fa.training.userservice.usermanagement.rbac.authorization.ScopeAccess;
import fa.training.userservice.usermanagement.rbac.trainee.Trainee;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class TraineeSkillInsightAccessPolicy {

    private final PermissionAuthorizationService authorizationService;

    public boolean canRead(Trainee trainee) {
        if (!authorizationService.hasPermission("TRAINEE_READ")) {
            return false;
        }
        ScopeAccess scope = authorizationService.currentScope("TRAINEE_READ");
        return scope.global() || trainee.getDepartmentIds().stream().anyMatch(scope.departmentIds()::contains);
    }
}
