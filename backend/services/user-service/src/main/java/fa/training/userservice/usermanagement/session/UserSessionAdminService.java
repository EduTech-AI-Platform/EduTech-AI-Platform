package fa.training.userservice.usermanagement.session;

import fa.training.userservice.security.UserPrincipal;
import fa.training.userservice.system.auth.session.LoginSessionService;
import fa.training.userservice.usermanagement.audit.Audit;
import fa.training.userservice.usermanagement.audit.AuditRepository;
import fa.training.userservice.usermanagement.rbac.assignment.ScopeType;
import fa.training.userservice.usermanagement.rbac.assignment.UserRoleAssignmentRepository;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import fa.training.userservice.usermanagement.rbac.user.UserSessionDTO;
import fa.training.userservice.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import fa.training.userservice.exception.BadRequestException;

@Service @RequiredArgsConstructor @Transactional
public class UserSessionAdminService {
    private final LoginSessionService sessions;
    private final UserRoleAssignmentRepository assignments;
    private final UserRepository users;
    private final AuditRepository audits;

    private UserPrincipal requireAdmin(String permission) {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof UserPrincipal principal))
            throw new AccessDeniedException("Super Admin access required");
        boolean allowed = assignments.findByUserId(principal.getUser().getId()).stream().anyMatch(a ->
                Boolean.TRUE.equals(a.getIsActive()) && a.getScopeType() == ScopeType.GLOBAL
                && a.getRole() != null && Boolean.TRUE.equals(a.getRole().getIsActive())
                && "ADMIN".equals(a.getRole().getName()) && a.getRole().getPermissions() != null
                && a.getRole().getPermissions().stream().anyMatch(p ->
                        Boolean.TRUE.equals(p.getIsActive()) && permission.equals(p.getCode())));
        if (!allowed) throw new AccessDeniedException("An active global ADMIN assignment with " + permission + " is required");
        return principal;
    }

    @Transactional(readOnly = true)
    public List<UserSessionDTO> list(Long userId) {
        requireAdmin("USER_SESSION_READ");
        requireUser(userId);
        return sessions.listActive(userId).stream().map(s -> UserSessionDTO.builder().id(s.getId())
                .createdAt(s.getCreatedAt()).expiryDate(s.getExpiresAt())
                .deviceInfo(s.getDeviceInfo()).ipAddress(s.getIpAddress()).isCurrent(false).build()).toList();
    }

    public void revoke(Long userId, Long sessionId, String reason) {
        UserPrincipal actor = requireAdmin("USER_SESSION_REVOKE");
        requireUser(userId);
        if (reason == null || reason.isBlank() || reason.length() > 500)
            throw new BadRequestException("A reason of 1–500 characters is required");
        if (sessionId == null) sessions.revokeAll(userId, null, actor.getUser().getId(), reason.trim());
        else sessions.revoke(userId, sessionId, actor.getUser().getId(), reason.trim());
        audits.save(Audit.builder()
                .module("SESSION")
                .actor(actor.getUsername())
                .action(sessionId == null ? "USER_SESSION_REVOKE_ALL" : "USER_SESSION_REVOKE")
                .object("user:" + userId + ";session:" + (sessionId == null ? "all" : sessionId))
                .result("Success")
                .description(reason.trim())
                .build());
    }

    private void requireUser(Long id) {
        if (!users.existsById(id)) throw new ResourceNotFoundException("User not found");
    }
}
