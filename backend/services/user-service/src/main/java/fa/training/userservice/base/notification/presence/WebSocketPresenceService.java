package fa.training.userservice.base.notification.presence;

import fa.training.userservice.base.notification.service.NotificationPublisher;
import fa.training.userservice.security.UserPrincipal;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.security.Principal;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class WebSocketPresenceService {

    private final NotificationPublisher notificationPublisher;
    private final UserRepository userRepository;
    private final ConcurrentMap<String, SessionRecord> activeSessions = new ConcurrentHashMap<>();

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    private static class SessionRecord {
        private String sessionId;
        private Long userId;
        private String email;
        private String fullName;
        private String status;
        private Instant connectedAt;
        private Instant lastActiveAt;
    }

    @EventListener
    public void onSessionConnected(SessionConnectedEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        String sessionId = accessor.getSessionId();
        if (sessionId == null) {
            return;
        }

        Map<String, Object> attrs = accessor.getSessionAttributes();
        Long userId = null;
        String email = null;
        String fullName = null;

        if (attrs != null) {
            if (attrs.get("userId") instanceof Number n) {
                userId = n.longValue();
            }
            if (attrs.get("email") instanceof String s) {
                email = s;
            }
            if (attrs.get("fullName") instanceof String s) {
                fullName = s;
            }
        }

        Principal p = event.getUser() != null ? event.getUser() : accessor.getUser();
        if (userId == null && p instanceof Authentication auth && auth.getPrincipal() instanceof UserPrincipal principal && principal.getUser() != null) {
            userId = principal.getUser().getId();
            email = principal.getUser().getEmail();
            fullName = principal.getUser().getFullName();
        } else if (userId == null && p != null && p.getName() != null) {
            Optional<User> uOpt = userRepository.findByEmail(p.getName());
            if (uOpt.isPresent()) {
                User u = uOpt.get();
                userId = u.getId();
                email = u.getEmail();
                fullName = u.getFullName();
            }
        }

        if (userId == null) {
            return;
        }

        if (fullName == null || fullName.isBlank()) {
            fullName = email != null ? email : "User #" + userId;
        }

        Instant now = Instant.now();
        activeSessions.put(sessionId, new SessionRecord(sessionId, userId, email, fullName, "ACTIVE", now, now));
        log.info("WebSocket user connected: sessionId={}, userId={}, email={}, fullName={}", sessionId, userId, email, fullName);
        broadcastPresence();
    }

    @EventListener
    public void onSessionDisconnected(SessionDisconnectEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        String sessionId = accessor.getSessionId();
        if (sessionId != null && activeSessions.remove(sessionId) != null) {
            log.info("WebSocket user disconnected: sessionId={}", sessionId);
            broadcastPresence();
        }
    }

    public void updateStatus(String sessionId, Long userId, String newStatus) {
        String normalizedStatus = "IDLE".equalsIgnoreCase(newStatus) ? "IDLE" : "ACTIVE";
        Instant now = Instant.now();
        boolean changed = false;

        if (sessionId != null && activeSessions.containsKey(sessionId)) {
            SessionRecord rec = activeSessions.get(sessionId);
            if (rec != null) {
                rec.setStatus(normalizedStatus);
                rec.setLastActiveAt(now);
                changed = true;
            }
        } else if (userId != null && sessionId != null) {
            String email = null;
            String fullName = null;
            Optional<User> uOpt = userRepository.findById(userId);
            if (uOpt.isPresent()) {
                email = uOpt.get().getEmail();
                fullName = uOpt.get().getFullName();
            }
            activeSessions.put(sessionId, new SessionRecord(sessionId, userId, email, fullName, normalizedStatus, now, now));
            changed = true;
        } else if (userId != null) {
            for (SessionRecord rec : activeSessions.values()) {
                if (userId.equals(rec.getUserId())) {
                    rec.setStatus(normalizedStatus);
                    rec.setLastActiveAt(now);
                    changed = true;
                }
            }
        }

        if (changed) {
            broadcastPresence();
        }
    }

    public List<UserPresenceDTO> getOnlineUsers() {
        Map<Long, List<SessionRecord>> grouped = activeSessions.values().stream()
                .filter(s -> s.getUserId() != null)
                .collect(Collectors.groupingBy(SessionRecord::getUserId));

        return grouped.entrySet().stream().map(entry -> {
            List<SessionRecord> userSessions = entry.getValue();
            SessionRecord first = userSessions.get(0);
            boolean hasActive = userSessions.stream().anyMatch(s -> "ACTIVE".equalsIgnoreCase(s.getStatus()));
            Instant latestActive = userSessions.stream()
                    .map(SessionRecord::getLastActiveAt)
                    .filter(Objects::nonNull)
                    .max(Comparator.naturalOrder())
                    .orElse(first.getLastActiveAt());
            Instant earliestConnect = userSessions.stream()
                    .map(SessionRecord::getConnectedAt)
                    .filter(Objects::nonNull)
                    .min(Comparator.naturalOrder())
                    .orElse(first.getConnectedAt());

            return UserPresenceDTO.builder()
                    .userId(entry.getKey())
                    .email(first.getEmail())
                    .fullName(first.getFullName())
                    .status(hasActive ? "ACTIVE" : "IDLE")
                    .lastActiveAt(latestActive)
                    .connectedAt(earliestConnect)
                    .build();
        }).sorted(Comparator.comparing(UserPresenceDTO::getFullName, Comparator.nullsLast(String.CASE_INSENSITIVE_ORDER)))
          .toList();
    }

    public boolean isUserOnline(Long userId) {
        if (userId == null) {
            return false;
        }
        return activeSessions.values().stream()
                .anyMatch(s -> userId.equals(s.getUserId()));
    }

    public void broadcastPresence() {
        notificationPublisher.sendToTopic("/topic/presence", getOnlineUsers());
    }
}
