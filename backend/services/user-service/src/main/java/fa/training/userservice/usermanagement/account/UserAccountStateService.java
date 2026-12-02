package fa.training.userservice.usermanagement.account;

import fa.training.userservice.exception.AccountStateConflictException;
import fa.training.userservice.exception.ResourceNotFoundException;
import fa.training.userservice.security.UserPrincipal;
import fa.training.userservice.system.auth.session.LoginSessionService;
import fa.training.userservice.usermanagement.audit.Audit;
import fa.training.userservice.usermanagement.audit.AuditRepository;
import fa.training.userservice.usermanagement.rbac.assignment.ScopeType;
import fa.training.userservice.usermanagement.rbac.assignment.UserRoleAssignment;
import fa.training.userservice.usermanagement.rbac.assignment.UserRoleAssignmentRepository;
import fa.training.userservice.usermanagement.rbac.role.RoleRepository;
import fa.training.userservice.usermanagement.rbac.user.*;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;
import fa.training.userservice.exception.BadRequestException;
import org.springframework.transaction.annotation.Isolation;

@Service
@RequiredArgsConstructor
@Transactional(isolation = Isolation.READ_COMMITTED)
public class UserAccountStateService {
    private final UserRepository users;
    private final RoleRepository roles;
    private final UserRoleAssignmentRepository assignments;
    private final LoginSessionService sessions;
    private final AuditRepository audits;
    private final EntityManager entityManager;
    private final fa.training.userservice.base.notification.service.NotificationPublisher notificationPublisher;
    private final fa.training.userservice.base.notification.presence.WebSocketPresenceService presenceService;

    public AccountStateResponse suspend(Long id, AccountStateRequest request) {
        return transition(id, request, UserStatus.SUSPENDED, "USER_SUSPEND");
    }

    public AccountStateResponse deactivate(Long id, AccountStateRequest request) {
        return transition(id, request, UserStatus.DEACTIVATED, "USER_DEACTIVATE");
    }

    public AccountStateResponse reactivate(Long id, AccountStateRequest request) {
        return transition(id, request, UserStatus.ACTIVE, "USER_REACTIVATE");
    }

    // Only called after a valid one-time ACCOUNT_SETUP token has been verified.
    public User completeSetup(Long id) {
        User user = lockUser(id);
        UserAccountStateRules.completeSetup(user);
        return user;
    }

    private AccountStateResponse transition(Long id, AccountStateRequest request, UserStatus next, String permission) {
        UserPrincipal actor = requireAdmin(permission);
        // Serializes account lifecycle decisions involving the last active global admin.
        roles.lockByName("ADMIN").orElseThrow(() -> new AccessDeniedException("Global administrator role is unavailable"));
        User user = lockUser(id);
        if (request == null || request.reason() == null || request.reason().isBlank() || request.reason().length() > 500)
            throw new BadRequestException("A reason of 1–500 characters is required");
        if (request.expectedStatus() != user.getStatus())
            throw new AccountStateConflictException("Account state changed. Refresh the user and try again.");
        UserStatus before = user.getStatus();
        boolean activeBefore = Boolean.TRUE.equals(user.getIsActive());
        boolean valid = switch (next) {
            case SUSPENDED -> before == UserStatus.ACTIVE || before == UserStatus.LOCKED;
            case DEACTIVATED -> before == UserStatus.ACTIVE || before == UserStatus.LOCKED || before == UserStatus.SUSPENDED;
            case ACTIVE -> (before == UserStatus.SUSPENDED || before == UserStatus.DEACTIVATED)
                    && user.getAccountSetupCompletedAt() != null;
            default -> false;
        };
        if (!valid) throw new AccountStateConflictException("Cannot change account from " + before + " to " + next);
        if (next != UserStatus.ACTIVE) {
            if (Objects.equals(actor.getUser().getId(), id))
                throw new AccountStateConflictException("You cannot suspend or deactivate your own account");
            boolean targetAdmin = assignments.findByUserId(id).stream().anyMatch(a -> Boolean.TRUE.equals(a.getIsActive())
                    && a.getScopeType() == ScopeType.GLOBAL && a.getRole() != null
                    && Boolean.TRUE.equals(a.getRole().getIsActive()) && "ADMIN".equals(a.getRole().getName()));
            if (targetAdmin && before == UserStatus.ACTIVE && activeBefore && assignments.countActiveGlobalAdmins() <= 1)
                throw new AccountStateConflictException("The last active Super Admin cannot be suspended or deactivated");
        }
        if (next == UserStatus.DEACTIVATED) {
            if (presenceService != null && presenceService.isUserOnline(id)) {
                throw new AccountStateConflictException("User is currently online and cannot be deactivated");
            }
        }
        UserAccountStateRules.apply(user, next);
        if (next == UserStatus.DEACTIVATED) {
            List<UserRoleAssignment> userAssignments = assignments.findByUserId(id);
            for (UserRoleAssignment assignment : userAssignments) {
                if (Boolean.TRUE.equals(assignment.getIsActive())) {
                    assignment.setIsActive(false);
                    assignments.save(assignment);
                }
            }
            user.setPasswordChangeRequired(true);
        } else if (next == UserStatus.ACTIVE && before == UserStatus.DEACTIVATED) {
            user.setPasswordChangeRequired(true);
        }
        // Preserve revocation on reactivation: old credentials never become valid again.
        sessions.revokeAll(id, null, actor.getUser().getId(), permission + ": " + request.reason().trim());
        users.save(user);
        audits.save(Audit.builder()
                .module("USER")
                .actor(actor.getUsername())
                .action(permission)
                .object("user:" + id)
                .result("Success")
                .beforeState("{\"status\":\"" + before + "\",\"isActive\":" + activeBefore + "}")
                .afterState("{\"status\":\"" + next + "\",\"isActive\":" + user.getIsActive() + "}")
                .description("before=" + before + ",isActive=" + activeBefore
                        + ";after=" + next + ",isActive=" + user.getIsActive() + ";reason=" + request.reason().trim())
                .build());
        try {
            notificationPublisher.sendToUser(id, fa.training.userservice.base.notification.dto.NotificationMessage.builder()
                    .type("ACCOUNT_STATUS_CHANGE")
                    .title("Account Status Updated: " + next)
                    .message("Your account status was changed to " + next + ". Reason: " + request.reason().trim())
                    .severity(next == UserStatus.ACTIVE 
                            ? fa.training.userservice.base.notification.dto.NotificationSeverity.SUCCESS 
                            : fa.training.userservice.base.notification.dto.NotificationSeverity.CRITICAL)
                    .build());
        } catch (Exception ignored) {
        }
        return new AccountStateResponse(id, user.getStatus(), Boolean.TRUE.equals(user.getIsActive()), user.getAccountSetupCompletedAt());
    }

    private User lockUser(Long id) {
        User user = users.lockForSessionChange(id).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        entityManager.refresh(user, LockModeType.PESSIMISTIC_WRITE);
        return user;
    }

    private UserPrincipal requireAdmin(String permission) {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof UserPrincipal actor)
                || !actor.isEnabled() || !actor.isAccountNonLocked()) throw new AccessDeniedException("Super Admin access required");
        boolean allowed = assignments.findByUserId(actor.getUser().getId()).stream().anyMatch(a ->
                Boolean.TRUE.equals(a.getIsActive()) && a.getScopeType() == ScopeType.GLOBAL
                && a.getRole() != null && Boolean.TRUE.equals(a.getRole().getIsActive()) && "ADMIN".equals(a.getRole().getName())
                && a.getRole().getPermissions() != null && a.getRole().getPermissions().stream()
                    .anyMatch(p -> Boolean.TRUE.equals(p.getIsActive()) && permission.equals(p.getCode())));
        if (!allowed) throw new AccessDeniedException("An active global ADMIN assignment with " + permission + " is required");
        return actor;
    }
}
