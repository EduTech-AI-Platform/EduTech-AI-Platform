package fa.training.userservice.usermanagement.reporting.service;

import fa.training.userservice.security.UserPrincipal;
import fa.training.userservice.usermanagement.account.UserAccountStateRules;
import fa.training.userservice.usermanagement.rbac.authorization.DepartmentScopeResolver;
import fa.training.userservice.usermanagement.rbac.authorization.ScopeAccess;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;

@Service @RequiredArgsConstructor
public class UserReportAuthorizationService {
    private final UserRepository users;
    private final DepartmentScopeResolver resolver;

    public long currentActorId() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || !(auth.getPrincipal() instanceof UserPrincipal principal))
            throw new AccessDeniedException("Authentication required");
        return principal.getUser().getId();
    }

    /** Explicit actor ID also works in workers; never installs a synthetic SecurityContext. */
    @Transactional(readOnly = true)
    public Access resolve(long actorId, boolean export) {
        var user = users.findById(actorId).orElseThrow(() -> new AccessDeniedException("Account unavailable"));
        if (!UserAccountStateRules.isLoginEligible(user) || UserAccountStateRules.isLocked(user))
            throw new AccessDeniedException("Account unavailable");
        var principal = UserPrincipal.fromUser(user);
        var codes = export ? List.of("USER_READ", "USER_REPORT_READ", "USER_EXPORT", "USER_REPORT_EXPORT")
                : List.of("USER_READ", "USER_REPORT_READ");
        boolean global = true;
        Set<Long> allowed = null;
        List<String> signature = new ArrayList<>();
        for (String code : codes) {
            if (principal.getAuthorities().stream().noneMatch(a -> code.equals(a.getAuthority())))
                throw new AccessDeniedException("Missing report permission");
            ScopeAccess scope = resolver.resolve(principal, code);
            signature.add(code + ":" + scope.global() + ":" + new TreeSet<>(scope.departmentIds()));
            if (!scope.global()) {
                global = false;
                if (allowed == null) allowed = new HashSet<>(scope.departmentIds());
                else allowed.retainAll(scope.departmentIds());
            }
        }
        return new Access(actorId, user.getEmail(), global,
                allowed == null ? Set.of() : Set.copyOf(allowed), String.join(";", signature));
    }
    public record Access(long actorId, String email, boolean global, Set<Long> departmentIds, String fingerprint) {
        public boolean allows(Long id) { return global || departmentIds.contains(id); }
    }
}
