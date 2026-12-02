package fa.training.userservice.usermanagement.audit.listener;

import fa.training.userservice.security.UserPrincipal;
import fa.training.userservice.system.auth.util.DeviceUtil;
import fa.training.userservice.usermanagement.audit.Audit;
import fa.training.userservice.usermanagement.audit.AuditRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.security.authentication.event.AbstractAuthenticationFailureEvent;
import org.springframework.security.authentication.event.AuthenticationSuccessEvent;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AuthenticationAuditEventListener {

    AuditRepository auditRepository;

    @EventListener
    public void onAuthenticationSuccess(AuthenticationSuccessEvent event) {
        try {
            Authentication auth = event.getAuthentication();
            if (auth == null) {
                return;
            }

            String actor = extractActor(auth);
            if (actor == null || "anonymousUser".equalsIgnoreCase(actor)) {
                return;
            }

            HttpServletRequest request = getCurrentHttpRequest();
            String ipAddress = DeviceUtil.extractClientIp(request);
            if (ipAddress == null || ipAddress.isBlank()) {
                ipAddress = "UNKNOWN";
            } else if ("0:0:0:0:0:0:0:1".equals(ipAddress) || "::1".equals(ipAddress)) {
                ipAddress = "127.0.0.1";
            }

            String userAgent = request != null ? request.getHeader("User-Agent") : null;
            String deviceInfo = DeviceUtil.parseDeviceInfo(userAgent);

            Audit audit = Audit.builder()
                    .module("AUTH")
                    .actor(actor)
                    .action("USER_LOGIN")
                    .object("auth:session")
                    .result("Success")
                    .description("User logged in successfully via " + deviceInfo)
                    .ipAddress(ipAddress)
                    .build();

            auditRepository.save(audit);
        } catch (Exception e) {
            log.error("Failed to record login success audit: {}", e.getMessage());
        }
    }

    @EventListener
    public void onAuthenticationFailure(AbstractAuthenticationFailureEvent event) {
        try {
            Authentication auth = event.getAuthentication();
            String actor = auth != null && auth.getName() != null ? auth.getName() : "Unknown";

            HttpServletRequest request = getCurrentHttpRequest();
            String ipAddress = DeviceUtil.extractClientIp(request);
            if (ipAddress == null || ipAddress.isBlank()) {
                ipAddress = "UNKNOWN";
            } else if ("0:0:0:0:0:0:0:1".equals(ipAddress) || "::1".equals(ipAddress)) {
                ipAddress = "127.0.0.1";
            }

            String exceptionMsg = event.getException() != null ? event.getException().getMessage() : "Authentication failed";

            Audit audit = Audit.builder()
                    .module("AUTH")
                    .actor(actor)
                    .action("USER_LOGIN")
                    .object("auth:session")
                    .result("Failed")
                    .description("Login attempt failed: " + exceptionMsg)
                    .ipAddress(ipAddress)
                    .build();

            auditRepository.save(audit);
        } catch (Exception e) {
            log.error("Failed to record login failure audit: {}", e.getMessage());
        }
    }

    private String extractActor(Authentication auth) {
        Object principal = auth.getPrincipal();
        if (principal instanceof UserPrincipal userPrincipal) {
            return userPrincipal.getUsername();
        } else if (principal instanceof org.springframework.security.core.userdetails.UserDetails userDetails) {
            return userDetails.getUsername();
        } else if (principal instanceof OAuth2User oauth2User) {
            Object email = oauth2User.getAttributes().get("email");
            return email != null ? email.toString() : oauth2User.getName();
        }
        return auth.getName();
    }

    private HttpServletRequest getCurrentHttpRequest() {
        ServletRequestAttributes attrs = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
        return attrs != null ? attrs.getRequest() : null;
    }
}
