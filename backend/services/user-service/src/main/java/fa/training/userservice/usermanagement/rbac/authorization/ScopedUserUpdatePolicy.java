package fa.training.userservice.usermanagement.rbac.authorization;
import fa.training.userservice.usermanagement.rbac.user.User;
import org.springframework.beans.BeanWrapperImpl;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;
import java.util.Set;
import java.util.Objects;
@Service @RequiredArgsConstructor
public class ScopedUserUpdatePolicy {
    private final PermissionAuthorizationService authorization;
    public void check(User user, Object request, Object current, String permission) {
        authorization.assertEntityScope(permission, user);
        ScopeAccess scope = authorization.currentScope(permission);
        if (scope.global()) return;
        if (user.getDepartmentIds().isEmpty() || !scope.departmentIds().containsAll(user.getDepartmentIds())
                || user.getRoleAssignments().stream().anyMatch(a -> Boolean.TRUE.equals(a.getIsActive())
                && a.getRole() != null && Boolean.TRUE.equals(a.getRole().getIsActive())
                && ("ADMIN".equals(a.getRole().getName()) || (a.getRole().getPermissions() != null
                && a.getRole().getPermissions().stream().anyMatch(p -> Boolean.TRUE.equals(p.getIsActive())
                && Set.of("USER_ASSIGN_ROLE", "ROLE_UPDATE", "PERMISSION_UPDATE", "MENU_UPDATE").contains(p.getCode()))))))
            throw new AccessDeniedException("This shared or administrative account must be updated by a global administrator");
        var input = new BeanWrapperImpl(request);
        var original = new BeanWrapperImpl(current);
        Set<String> allowed = Set.of("firstName", "lastName", "phone", "dateOfBirth", "gender", "address", "levelId", "skillIds");
        for (var property : input.getPropertyDescriptors()) {
            String name = property.getName();
            if (name.equals("class") || allowed.contains(name) || !input.isReadableProperty(name)) continue;
            Object value = input.getPropertyValue(name);
            if (value != null && (!original.isReadableProperty(name) || !Objects.equals(value, original.getPropertyValue(name))))
                throw new AccessDeniedException("Field requires global permission: " + name);
        }
    }
}
