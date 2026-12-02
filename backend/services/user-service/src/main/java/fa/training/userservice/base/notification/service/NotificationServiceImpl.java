package fa.training.userservice.base.notification.service;

import fa.training.userservice.base.notification.dto.NotificationMessage;
import fa.training.userservice.base.notification.dto.NotificationSeverity;
import fa.training.userservice.base.notification.entity.Notification;
import fa.training.userservice.base.notification.repository.NotificationRepository;
import fa.training.userservice.exception.ResourceNotFoundException;
import fa.training.userservice.security.UserPrincipal;
import fa.training.userservice.usermanagement.abuse.service.RateLimitStorage;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class NotificationServiceImpl implements NotificationService {

    private final NotificationRepository notificationRepository;
    private final ObjectMapper objectMapper;

    @Autowired(required = false)
    private RateLimitStorage rateLimitStorage;

    @Override
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Notification save(NotificationMessage message) {
        if (message == null) {
            return null;
        }

        String metadataJson = null;
        if (message.getMetadata() != null && !message.getMetadata().isEmpty()) {
            try {
                metadataJson = objectMapper.writeValueAsString(message.getMetadata());
            } catch (Exception e) {
                log.warn("Failed to serialize notification metadata: {}", e.getMessage());
            }
        }

        Notification entity = Notification.builder()
                .messageId(message.getId())
                .type(message.getType() != null ? message.getType() : "GENERAL")
                .title(message.getTitle() != null ? message.getTitle() : "Notification")
                .message(message.getMessage())
                .severity(message.getSeverity() != null ? message.getSeverity() : NotificationSeverity.INFO)
                .targetUserId(message.getTargetUserId())
                .targetUserEmail(message.getTargetUserEmail())
                .targetRole(message.getTargetRole())
                .targetPermission(message.getTargetPermission())
                .actionUrl(message.getActionUrl())
                .metadataJson(metadataJson)
                .isRead(Boolean.TRUE.equals(message.getRead()))
                .readAt(message.getReadAt())
                .build();

        Notification saved = notificationRepository.save(entity);
        message.setDbId(saved.getId());
        return saved;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<NotificationMessage> getMyNotifications(UserPrincipal principal, boolean unreadOnly, Pageable pageable) {
        if (principal == null || principal.getUser() == null) {
            return Page.empty(pageable);
        }

        Long userId = principal.getUser().getId();
        String email = principal.getUser().getEmail();
        Set<String> roles = extractRoles(principal);
        Set<String> permissions = extractPermissions(principal);

        Page<Notification> page = unreadOnly
                ? notificationRepository.findUnreadAccessibleNotifications(userId, email, roles, permissions, pageable)
                : notificationRepository.findAccessibleNotifications(userId, email, roles, permissions, pageable);

        return page.map(this::toDto);
    }

    @Override
    @Transactional(readOnly = true)
    public long getUnreadCount(UserPrincipal principal) {
        if (principal == null || principal.getUser() == null) {
            return 0;
        }

        Long userId = principal.getUser().getId();
        String email = principal.getUser().getEmail();
        Set<String> roles = extractRoles(principal);
        Set<String> permissions = extractPermissions(principal);

        return notificationRepository.countUnreadAccessibleNotifications(userId, email, roles, permissions);
    }

    @Override
    @Transactional
    public NotificationMessage markAsRead(Long id, UserPrincipal principal) {
        Notification notification = notificationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found with id: " + id));

        notification.setIsRead(true);
        notification.setReadAt(LocalDateTime.now());
        Notification saved = notificationRepository.save(notification);
        return toDto(saved);
    }

    @Override
    @Transactional
    public void markAllAsRead(UserPrincipal principal) {
        if (principal == null || principal.getUser() == null) {
            return;
        }

        Long userId = principal.getUser().getId();
        String email = principal.getUser().getEmail();
        Set<String> roles = extractRoles(principal);
        Set<String> permissions = extractPermissions(principal);

        notificationRepository.markAllAsReadForUser(userId, email, roles, permissions, LocalDateTime.now());
    }

    @Override
    @Transactional
    public void deleteNotification(Long id, UserPrincipal principal) {
        Notification notification = notificationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found with id: " + id));

        notification.setIsActive(false);
        notificationRepository.save(notification);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<NotificationMessage> getSecurityAlerts(String status, String severity, String search, Pageable pageable) {
        List<Notification> entities = notificationRepository.findAllSecurityAlerts();
        String normalizedStatus = status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)
                ? status.trim().toUpperCase(Locale.ROOT)
                : null;
        String normalizedSeverity = severity != null && !severity.isBlank() && !"ALL".equalsIgnoreCase(severity)
                ? severity.trim().toUpperCase(Locale.ROOT)
                : null;
        String normalizedSearch = search != null && !search.isBlank()
                ? search.trim().toLowerCase(Locale.ROOT)
                : null;

        List<NotificationMessage> filtered = new ArrayList<>();
        for (Notification entity : entities) {
            NotificationMessage dto = toDto(entity);
            Map<String, Object> meta = dto.getMetadata() != null
                    ? new HashMap<>(dto.getMetadata())
                    : new HashMap<>();

            String metaStatus = meta.get("status") != null
                    ? String.valueOf(meta.get("status")).toUpperCase(Locale.ROOT)
                    : ("ABUSE_WARNING".equalsIgnoreCase(dto.getType()) ? "WARNING" : "BLOCKED");
            meta.put("status", metaStatus);

            String clientKey = meta.get("clientKey") != null ? String.valueOf(meta.get("clientKey")) : null;
            if (clientKey == null && meta.get("userId") != null) {
                clientKey = "user:" + meta.get("userId");
            }
            if (rateLimitStorage != null && clientKey != null) {
                meta.put("currentlyBlocked", rateLimitStorage.isBlocked(clientKey));
            }
            dto.setMetadata(meta);

            if (normalizedStatus != null && !normalizedStatus.equals(metaStatus)) {
                continue;
            }
            if (normalizedSeverity != null && (dto.getSeverity() == null || !normalizedSeverity.equals(dto.getSeverity().name()))) {
                continue;
            }
            if (normalizedSearch != null && !matchesSearch(dto, meta, normalizedSearch)) {
                continue;
            }
            filtered.add(dto);
        }

        int start = (int) pageable.getOffset();
        if (start >= filtered.size()) {
            return new PageImpl<>(Collections.emptyList(), pageable, filtered.size());
        }
        int end = Math.min(start + pageable.getPageSize(), filtered.size());
        return new PageImpl<>(filtered.subList(start, end), pageable, filtered.size());
    }

    @Override
    @Transactional
    public int markSecurityAlertsUnblocked(Long userId, String clientKey) {
        String targetKey = clientKey != null && !clientKey.isBlank()
                ? clientKey.trim()
                : (userId != null ? "user:" + userId : null);

        if (rateLimitStorage != null) {
            if (userId != null) {
                rateLimitStorage.unblock("user:" + userId);
            }
            if (targetKey != null) {
                rateLimitStorage.unblock(targetKey);
            }
        }

        List<Notification> alerts = notificationRepository.findAllSecurityAlerts();
        int updatedCount = 0;
        String nowStr = LocalDateTime.now().toString();

        for (Notification alert : alerts) {
            Map<String, Object> meta = parseMetadata(alert.getMetadataJson());
            Object metaUserId = meta.get("userId") != null ? meta.get("userId") : meta.get("offenderUserId");
            String metaClientKey = meta.get("clientKey") != null ? String.valueOf(meta.get("clientKey")) : null;

            boolean matchUser = userId != null && metaUserId != null && String.valueOf(userId).equals(String.valueOf(metaUserId));
            boolean matchKey = targetKey != null && targetKey.equalsIgnoreCase(metaClientKey);

            if (matchUser || matchKey) {
                String currentStatus = meta.get("status") != null ? String.valueOf(meta.get("status")) : "BLOCKED";
                if (!"WARNING".equalsIgnoreCase(currentStatus)) {
                    meta.put("status", "UNBLOCKED");
                }
                meta.put("currentlyBlocked", false);
                meta.put("unblockedAt", nowStr);
                try {
                    alert.setMetadataJson(objectMapper.writeValueAsString(meta));
                    alert.setIsRead(true);
                    if (alert.getReadAt() == null) {
                        alert.setReadAt(LocalDateTime.now());
                    }
                    notificationRepository.save(alert);
                    updatedCount++;
                } catch (Exception e) {
                    log.warn("Failed to update unblocked metadata for notification {}: {}", alert.getId(), e.getMessage());
                }
            }
        }
        return updatedCount;
    }

    private boolean matchesSearch(NotificationMessage dto, Map<String, Object> meta, String q) {
        if (dto.getTitle() != null && dto.getTitle().toLowerCase(Locale.ROOT).contains(q)) return true;
        if (dto.getMessage() != null && dto.getMessage().toLowerCase(Locale.ROOT).contains(q)) return true;
        for (String key : List.of("email", "offenderEmail", "ip", "clientIp", "endpoint", "userId", "offenderUserId", "clientKey")) {
            Object val = meta.get(key);
            if (val != null && String.valueOf(val).toLowerCase(Locale.ROOT).contains(q)) {
                return true;
            }
        }
        return false;
    }

    private Map<String, Object> parseMetadata(String metadataJson) {
        if (metadataJson != null && !metadataJson.isBlank()) {
            try {
                return objectMapper.readValue(metadataJson, new TypeReference<>() {});
            } catch (Exception e) {
                log.warn("Failed to deserialize notification metadata: {}", e.getMessage());
            }
        }
        return new HashMap<>();
    }

    private NotificationMessage toDto(Notification entity) {
        Map<String, Object> metadata = entity.getMetadataJson() != null && !entity.getMetadataJson().isBlank()
                ? parseMetadata(entity.getMetadataJson())
                : null;

        return NotificationMessage.builder()
                .id(entity.getMessageId() != null ? entity.getMessageId() : String.valueOf(entity.getId()))
                .dbId(entity.getId())
                .type(entity.getType())
                .title(entity.getTitle())
                .message(entity.getMessage())
                .severity(entity.getSeverity())
                .timestamp(entity.getCreatedAt() != null ? entity.getCreatedAt() : LocalDateTime.now())
                .targetUserId(entity.getTargetUserId())
                .targetUserEmail(entity.getTargetUserEmail())
                .targetRole(entity.getTargetRole())
                .targetPermission(entity.getTargetPermission())
                .actionUrl(entity.getActionUrl())
                .metadata(metadata)
                .read(Boolean.TRUE.equals(entity.getIsRead()))
                .readAt(entity.getReadAt())
                .build();
    }

    private Set<String> extractRoles(UserPrincipal principal) {
        Set<String> roles = new HashSet<>();
        if (principal.getAuthorities() != null) {
            for (GrantedAuthority ga : principal.getAuthorities()) {
                String auth = ga.getAuthority();
                if (auth != null && auth.startsWith("ROLE_")) {
                    String upper = auth.toUpperCase(Locale.ROOT);
                    roles.add(upper);
                    roles.add(upper.substring(5));
                }
            }
        }
        if (roles.isEmpty()) {
            roles.add("__NO_ROLE__");
        }
        return roles;
    }

    private Set<String> extractPermissions(UserPrincipal principal) {
        Set<String> permissions = new HashSet<>();
        if (principal.getAuthorities() != null) {
            for (GrantedAuthority ga : principal.getAuthorities()) {
                String auth = ga.getAuthority();
                if (auth != null && !auth.startsWith("ROLE_")) {
                    permissions.add(auth.toUpperCase(Locale.ROOT));
                }
            }
        }
        if (permissions.isEmpty()) {
            permissions.add("__NO_PERMISSION__");
        }
        return permissions;
    }
}
