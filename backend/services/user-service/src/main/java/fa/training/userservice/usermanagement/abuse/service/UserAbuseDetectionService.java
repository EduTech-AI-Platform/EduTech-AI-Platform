package fa.training.userservice.usermanagement.abuse.service;

import fa.training.userservice.base.notification.dto.NotificationMessage;
import fa.training.userservice.base.notification.dto.NotificationSeverity;
import fa.training.userservice.base.notification.service.NotificationPublisher;
import fa.training.userservice.usermanagement.abuse.config.RateLimitProperties;
import fa.training.userservice.usermanagement.securitysettings.SecuritySetting;
import fa.training.userservice.usermanagement.securitysettings.SecuritySettingRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class UserAbuseDetectionService {

    private final RateLimitProperties properties;
    private final SecuritySettingRepository securitySettingRepository;
    private final RateLimitStorage rateLimitStorage;
    private final NotificationPublisher notificationPublisher;

    public void trackRequest(Long userId, String email, String clientIp, String endpoint, String httpMethod) {
        // Dynamic settings read directly from System Settings
        SecuritySetting setting = securitySettingRepository.findFirstByOrderByIdAsc().orElse(null);

        boolean isEnabled = setting != null && setting.getRateLimitEnabled() != null
                ? setting.getRateLimitEnabled()
                : properties.isEnabled();

        if (!isEnabled) {
            return;
        }

        int windowSeconds = setting != null && setting.getRateLimitWindowSeconds() != null
                ? setting.getRateLimitWindowSeconds()
                : properties.getWindowSeconds();

        int warningThreshold = setting != null && setting.getRateLimitWarningThreshold() != null
                ? setting.getRateLimitWarningThreshold()
                : properties.getWarningThreshold();

        int blockThreshold = setting != null && setting.getRateLimitBlockThreshold() != null
                ? setting.getRateLimitBlockThreshold()
                : properties.getBlockThreshold();

        int cooldownSeconds = setting != null && setting.getRateLimitCooldownSeconds() != null
                ? setting.getRateLimitCooldownSeconds()
                : properties.getCooldownSeconds();

        String clientKey = userId != null ? "user:" + userId : "ip:" + clientIp;
        String activityCategory = activityCategoryFor(httpMethod);
        long windowMs = windowSeconds * 1000L;
        long cooldownMs = cooldownSeconds * 1000L;

        if (rateLimitStorage.isBlocked(clientKey)) {
            log.warn("Blocked client attempted request: key={}, endpoint={}", clientKey, endpoint);
            throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Rate limit exceeded. Temporary cooldown active. Please wait a few moments before trying again."
            );
        }

        int requestCount = rateLimitStorage.recordAndCount(clientKey, windowMs);
        int categoryRequestCount = rateLimitStorage.recordAndCount(
                clientKey + ":activity:" + activityCategory, windowMs
        );

        // 1. Check BLOCK threshold first
        if (requestCount >= blockThreshold) {
            rateLimitStorage.block(clientKey, cooldownMs);
            String storageMode = rateLimitStorage.isUsingRedis() ? "REDIS" : "IN_MEMORY";
            log.warn("Rate limit block triggered [storage={}]: key={}, count={}, blockThreshold={}, endpoint={}",
                    storageMode, clientKey, requestCount, blockThreshold, endpoint);

            Map<String, Object> userMeta = buildViolationMetadata(
                    clientKey, userId, email, clientIp, endpoint, requestCount, "BLOCKED", storageMode,
                    windowSeconds, cooldownSeconds, httpMethod, activityCategory, categoryRequestCount
            );

            NotificationMessage userAlert = NotificationMessage.builder()
                    .type("SECURITY_ALERT")
                    .title("Request Limit Exceeded")
                    .message("Your requests have been temporarily restricted for " + cooldownSeconds +
                            " seconds due to unusually high traffic (" + requestCount + " requests).")
                    .severity(NotificationSeverity.CRITICAL)
                    .targetUserId(userId)
                    .targetUserEmail(email)
                    .metadata(userMeta)
                    .build();

            if (userId != null) {
                notificationPublisher.sendToUser(userId, userAlert);
            } else if (email != null) {
                notificationPublisher.sendToUser(email, userAlert);
            }

            Map<String, Object> adminMeta = buildViolationMetadata(
                    clientKey, userId, email, clientIp, endpoint, requestCount, "BLOCKED", storageMode,
                    windowSeconds, cooldownSeconds, httpMethod, activityCategory, categoryRequestCount
            );

            NotificationMessage adminAlert = NotificationMessage.builder()
                    .type("ABUSE_DETECTION")
                    .title("API Abuse Alert: User Blocked")
                    .message(String.format("Client [%s] (IP: %s) exceeded block threshold (%d) with %d requests on %s. Cooldown of %ds applied (%s).",
                            email != null ? email : clientKey, clientIp, blockThreshold, requestCount, endpoint, cooldownSeconds, storageMode))
                    .severity(NotificationSeverity.CRITICAL)
                    .targetPermission("SECURITY_ALERT_READ")
                    .metadata(adminMeta)
                    .build();
            notificationPublisher.sendToPermission("SECURITY_ALERT_READ", adminAlert);

            throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Too many requests. Please slow down to prevent account restrictions."
            );
        }

        // 2. Check WARNING threshold: Only trigger ONCE per sliding window
        if (categoryRequestCount >= warningThreshold) {
            String warningKey = clientKey + ":warning:" + activityCategory;
            if (rateLimitStorage.tryAcquireWindowWarningPermission(warningKey, windowMs)) {
                String storageMode = rateLimitStorage.isUsingRedis() ? "REDIS" : "IN_MEMORY";
                log.info("Rate limit warning triggered (ONCE per activity category and window {}s) [storage={}]: key={}, method={}, category={}, count={}, warningThreshold={}",
                        windowSeconds, storageMode, clientKey, httpMethod, activityCategory, categoryRequestCount, warningThreshold);

                Map<String, Object> warningMeta = buildViolationMetadata(
                        clientKey, userId, email, clientIp, endpoint, requestCount, "WARNING", storageMode,
                        windowSeconds, cooldownSeconds, httpMethod, activityCategory, categoryRequestCount
                );

                NotificationMessage warningMessage = NotificationMessage.builder()
                        .type("RATE_LIMIT_WARNING")
                        .title("High Request Frequency Detected")
                        .message("You have made " + requestCount + " requests in the last " + windowSeconds +
                                " seconds. Continued rapid activity may result in temporary restriction.")
                        .severity(NotificationSeverity.WARNING)
                        .targetUserId(userId)
                        .targetUserEmail(email)
                        .metadata(warningMeta)
                        .build();

                if (userId != null) {
                    notificationPublisher.sendToUser(userId, warningMessage);
                } else if (email != null) {
                    notificationPublisher.sendToUser(email, warningMessage);
                }

                Map<String, Object> adminWarningMeta = buildViolationMetadata(
                        clientKey, userId, email, clientIp, endpoint, requestCount, "WARNING", storageMode,
                        windowSeconds, cooldownSeconds, httpMethod, activityCategory, categoryRequestCount
                );

                NotificationMessage adminWarningAlert = NotificationMessage.builder()
                        .type("ABUSE_WARNING")
                        .title("High Request Warning: Abnormal Traffic")
                        .message(buildActivityWarningMessage(email, activityCategory, categoryRequestCount, windowSeconds))
                        .severity(NotificationSeverity.WARNING)
                        .targetPermission("SECURITY_ALERT_READ")
                        .metadata(adminWarningMeta)
                        .build();
                notificationPublisher.sendToPermission("SECURITY_ALERT_READ", adminWarningAlert);
            }
        }
    }

    private Map<String, Object> buildViolationMetadata(
            String clientKey,
            Long userId,
            String email,
            String clientIp,
            String endpoint,
            int requestCount,
            String status,
            String storageMode,
            int windowSeconds,
            int cooldownSeconds,
            String httpMethod,
            String activityCategory,
            int categoryRequestCount
    ) {
        Map<String, Object> meta = new HashMap<>();
        meta.put("clientKey", clientKey);
        meta.put("endpoint", endpoint);
        meta.put("count", requestCount);
        meta.put("requestCount", requestCount);
        meta.put("ip", clientIp);
        meta.put("clientIp", clientIp);
        meta.put("status", status);
        meta.put("targetType", userId != null ? "USER" : "IP");
        meta.put("storageMode", storageMode);
        meta.put("cooldownSeconds", cooldownSeconds);
        meta.put("windowSeconds", windowSeconds);
        meta.put("httpMethod", httpMethod);
        meta.put("activityCategory", activityCategory);
        meta.put("categoryRequestCount", categoryRequestCount);
        if (userId != null) {
            meta.put("userId", userId);
            meta.put("offenderUserId", userId);
        }
        if (email != null) {
            meta.put("email", email);
            meta.put("offenderEmail", email);
        }
        return meta;
    }

    private String activityCategoryFor(String httpMethod) {
        if ("GET".equalsIgnoreCase(httpMethod) || "HEAD".equalsIgnoreCase(httpMethod)
                || "OPTIONS".equalsIgnoreCase(httpMethod)) {
            return "VIEW";
        }
        if ("DELETE".equalsIgnoreCase(httpMethod)) {
            return "DELETION";
        }
        return "SUBMISSION";
    }

    private String buildActivityWarningMessage(String email, String activityCategory, int count, int windowSeconds) {
        String userLabel = email != null && !email.isBlank() ? email : "an unknown user";
        return switch (activityCategory) {
            case "VIEW" -> String.format(
                    "High data viewing activity: User %s performed %d view/reload requests in %d seconds.",
                    userLabel, count, windowSeconds
            );
            case "DELETION" -> String.format(
                    "Frequent data deletion: User %s performed %d deletion actions in %d seconds.",
                    userLabel, count, windowSeconds
            );
            default -> String.format(
                    "Frequent data submission: User %s repeatedly submitted or updated data %d times in a short period.",
                    userLabel, count
            );
        };
    }
}
