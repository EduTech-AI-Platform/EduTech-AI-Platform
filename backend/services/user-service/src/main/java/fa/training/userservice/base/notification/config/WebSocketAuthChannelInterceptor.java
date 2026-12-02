package fa.training.userservice.base.notification.config;

import fa.training.userservice.security.UserDetailsServiceImpl;
import fa.training.userservice.security.UserPrincipal;
import fa.training.userservice.system.auth.token.refresh.RefreshTokenService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class WebSocketAuthChannelInterceptor implements ChannelInterceptor {

    private final RefreshTokenService refreshTokenService;
    private final UserDetailsServiceImpl userDetailsService;

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor != null && StompCommand.CONNECT.equals(accessor.getCommand())) {
            String token = extractToken(accessor);
            if (token != null && !token.isBlank()) {
                try {
                    Jwt jwt = refreshTokenService.decodeAccessToken(token);
                    String username = jwt.getSubject();
                    UserDetails userDetails = userDetailsService.loadUserByUsername(username);

                    if (userDetails.isEnabled() && userDetails.isAccountNonLocked()) {
                        UsernamePasswordAuthenticationToken auth =
                                new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());
                        accessor.setUser(auth);

                        if (userDetails instanceof UserPrincipal principal && principal.getUser() != null) {
                            if (accessor.getSessionAttributes() != null) {
                                accessor.getSessionAttributes().put("userId", principal.getUser().getId());
                                accessor.getSessionAttributes().put("email", principal.getUser().getEmail());
                                accessor.getSessionAttributes().put("fullName", principal.getUser().getFullName());
                            }
                        }
                        log.debug("WebSocket authenticated for user: {}", username);
                    } else {
                        log.warn("WebSocket auth rejected: user {} is locked or disabled", username);
                    }
                } catch (Exception ex) {
                    log.warn("WebSocket authentication failed: {}", ex.getMessage());
                }
            }
        } else if (accessor != null && StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {
            String destination = accessor.getDestination();
            if (destination != null && destination.startsWith("/topic/permission.")) {
                String perm = destination.substring("/topic/permission.".length()).trim().toUpperCase();
                Authentication auth =
                        accessor.getUser() instanceof Authentication a ? a : null;
                boolean hasPerm = auth != null && auth.getAuthorities().stream()
                        .anyMatch(granted -> granted.getAuthority().equalsIgnoreCase(perm));
                if (!hasPerm) {
                    log.warn("WebSocket subscription to {} rejected for user {}", destination, auth != null ? auth.getName() : "anonymous");
                    return null;
                }
            } else if (destination != null && destination.startsWith("/topic/role.")) {
                String role = destination.substring("/topic/role.".length()).trim().toUpperCase();
                String roleName = role.replaceFirst("^ROLE_", "");
                Authentication auth =
                        accessor.getUser() instanceof Authentication a ? a : null;
                boolean hasRole = auth != null && auth.getAuthorities().stream()
                        .anyMatch(granted -> {
                            String ga = granted.getAuthority().toUpperCase();
                            return ga.equals("ROLE_" + roleName) || ga.equals(roleName);
                        });
                if (!hasRole) {
                    log.warn("WebSocket subscription to {} rejected for user {}", destination, auth != null ? auth.getName() : "anonymous");
                    return null;
                }
            }
        }
        return message;
    }

    private String extractToken(StompHeaderAccessor accessor) {
        List<String> authHeaders = accessor.getNativeHeader("Authorization");
        if (authHeaders == null || authHeaders.isEmpty()) {
            authHeaders = accessor.getNativeHeader("authorization");
        }
        if (authHeaders != null && !authHeaders.isEmpty()) {
            String header = authHeaders.get(0);
            if (header != null && header.toLowerCase().startsWith("bearer ")) {
                return header.substring(7).trim();
            }
        }
        List<String> tokenHeaders = accessor.getNativeHeader("token");
        if (tokenHeaders == null || tokenHeaders.isEmpty()) {
            tokenHeaders = accessor.getNativeHeader("Token");
        }
        if (tokenHeaders != null && !tokenHeaders.isEmpty()) {
            return tokenHeaders.get(0).trim();
        }
        return null;
    }
}
