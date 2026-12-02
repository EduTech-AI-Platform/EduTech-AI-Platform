package fa.training.userservice.security;

import fa.training.userservice.usermanagement.rbac.assignment.UserRoleAssignment;
import fa.training.userservice.usermanagement.rbac.permission.Permission;
import fa.training.userservice.usermanagement.rbac.role.Role;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserStatus;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.experimental.FieldDefaults;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.HashSet;
import java.util.Set;
import fa.training.userservice.usermanagement.account.UserAccountStateRules;

@Getter
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class UserPrincipal implements UserDetails {

    private User user;
    private Collection<? extends GrantedAuthority> authorities;

    public static UserPrincipal fromUser(User from) {
        Set<GrantedAuthority> authorities = new HashSet<>();

        for (UserRoleAssignment assignment : from.getRoleAssignments()) {
            if (!Boolean.TRUE.equals(assignment.getIsActive())) {
                continue;
            }
            Role role = assignment.getRole();
            if (role == null || !Boolean.TRUE.equals(role.getIsActive())) {
                continue;
            }

            authorities.add(new SimpleGrantedAuthority("ROLE_" + role.getName()));
            if (role.getPermissions() == null) {
                continue;
            }
            for (Permission permission : role.getPermissions()) {
                if (Boolean.TRUE.equals(permission.getIsActive()) && permission.getCode() != null) {
                    authorities.add(new SimpleGrantedAuthority(permission.getCode()));
                }
            }
        }

        return new UserPrincipal(from, authorities);
    }

    @Override
    public String getPassword() {
        return user.getPasswordHash();
    }

    @Override
    public String getUsername() {
        return user.getEmail();
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        if (user == null) {
            return true;
        }
        return !UserAccountStateRules.isLocked(user);
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @Override
    public boolean isEnabled() {
        return UserAccountStateRules.isLoginEligible(user);
    }
}