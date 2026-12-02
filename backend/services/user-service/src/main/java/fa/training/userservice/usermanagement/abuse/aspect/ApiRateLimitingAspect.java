package fa.training.userservice.usermanagement.abuse.aspect;

import fa.training.userservice.security.UserPrincipal;
import fa.training.userservice.usermanagement.abuse.service.UserAbuseDetectionService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.annotation.Before;
import org.aspectj.lang.annotation.Pointcut;
import org.springframework.core.annotation.Order;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

@Slf4j
@Aspect
@Order(10)
@Component
@RequiredArgsConstructor
public class ApiRateLimitingAspect {

    private static final String ALREADY_COUNTED_ATTR = "API_RATE_LIMIT_COUNTED";

    private final UserAbuseDetectionService abuseDetectionService;

    @Pointcut("within(@org.springframework.web.bind.annotation.RestController *) " +
            "|| execution(* fa.training.userservice.base.crud.controller..*(..))")
    public void restControllerPointcut() {}

    @Before("restControllerPointcut()")
    public void inspectRequest() {
        ServletRequestAttributes attributes =
                (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
        if (attributes == null) {
            return;
        }

        HttpServletRequest request = attributes.getRequest();
        if (Boolean.TRUE.equals(request.getAttribute(ALREADY_COUNTED_ATTR))) {
            return;
        }
        request.setAttribute(ALREADY_COUNTED_ATTR, Boolean.TRUE);

        String uri = request.getRequestURI();

        if (uri.startsWith("/ws/") || uri.startsWith("/api/notifications") || uri.startsWith("/swagger") || uri.startsWith("/v3/api-docs") || uri.startsWith("/actuator")) {
            return;
        }

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getPrincipal())) {
            // Whitelist: Skip Rate Limiting and Abuse Detection entirely for ADMIN role
            if (isAdmin(auth)) {
                log.trace("Skipping rate limit check for Admin user: {}", auth.getName());
                return;
            }
        }

        String clientIp = extractClientIp(request);
        Long userId = null;
        String email = null;

        if (auth != null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getPrincipal())) {
            Object principal = auth.getPrincipal();
            if (principal instanceof UserPrincipal userPrincipal) {
                if (userPrincipal.getUser() != null) {
                    userId = userPrincipal.getUser().getId();
                }
                email = userPrincipal.getUsername();
            } else if (principal instanceof org.springframework.security.core.userdetails.UserDetails userDetails) {
                email = userDetails.getUsername();
            } else {
                email = auth.getName();
            }
        }

        abuseDetectionService.trackRequest(userId, email, clientIp, uri, request.getMethod());
    }

    private boolean isAdmin(Authentication auth) {
        if (auth.getAuthorities() == null) {
            return false;
        }
        for (GrantedAuthority ga : auth.getAuthorities()) {
            String authority = ga.getAuthority();
            if (authority != null) {
                String upper = authority.trim().toUpperCase();
                if ("ROLE_ADMIN".equals(upper) || "ADMIN".equals(upper)) {
                    return true;
                }
            }
        }
        return false;
    }

    private String extractClientIp(HttpServletRequest request) {
        String xfHeader = request.getHeader("X-Forwarded-For");
        String ip;
        if (xfHeader == null || xfHeader.isBlank() || "unknown".equalsIgnoreCase(xfHeader)) {
            ip = request.getRemoteAddr();
        } else {
            ip = xfHeader.split(",")[0].trim();
        }
        if (ip == null || ip.isBlank() || "0:0:0:0:0:0:0:1".equals(ip) || "::1".equals(ip)) {
            return "127.0.0.1";
        }
        return ip.replace(':', '_');
    }
}
