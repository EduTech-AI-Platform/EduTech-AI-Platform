package fa.training.userservice.usermanagement.securitysettings;

import fa.training.userservice.base.notification.dto.NotificationMessage;
import fa.training.userservice.base.notification.dto.NotificationSeverity;
import fa.training.userservice.base.notification.service.NotificationPublisher;
import fa.training.userservice.system.auth.bruteforce.BruteForceProperties;
import fa.training.userservice.usermanagement.abuse.config.RateLimitProperties;
import fa.training.userservice.usermanagement.abuse.service.RateLimitStorage;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class SecuritySettingServiceImpl implements SecuritySettingService {

    private final SecuritySettingRepository repository;
    private final RateLimitProperties rateLimitProperties;
    private final BruteForceProperties bruteForceProperties;
    private final RateLimitStorage rateLimitStorage;
    private final NotificationPublisher notificationPublisher;

    @PostConstruct
    public void init() {
        SecuritySetting setting = repository.findFirstByOrderByIdAsc().orElseGet(() -> {
            SecuritySetting defaultSetting = SecuritySetting.builder()
                    .rateLimitEnabled(rateLimitProperties.isEnabled())
                    .rateLimitWindowSeconds(rateLimitProperties.getWindowSeconds())
                    .rateLimitWarningThreshold(rateLimitProperties.getWarningThreshold())
                    .rateLimitBlockThreshold(rateLimitProperties.getBlockThreshold())
                    .rateLimitCooldownSeconds(rateLimitProperties.getCooldownSeconds())
                    .rateLimitWarningCooldownSeconds(rateLimitProperties.getWarningCooldownSeconds())
                    .maxFailedLoginAttempts(bruteForceProperties.getMaxAttempts())
                    .lockoutDurationMinutes(bruteForceProperties.getDurationMinutes())
                    .build();
            return repository.save(defaultSetting);
        });

        applyProperties(setting);
    }

    @Override
    @Transactional(readOnly = true)
    public SecuritySettingDTO getSettings() {
        SecuritySetting setting = repository.findFirstByOrderByIdAsc().orElseGet(() -> {
            SecuritySetting defaultSetting = SecuritySetting.builder()
                    .rateLimitEnabled(rateLimitProperties.isEnabled())
                    .rateLimitWindowSeconds(rateLimitProperties.getWindowSeconds())
                    .rateLimitWarningThreshold(rateLimitProperties.getWarningThreshold())
                    .rateLimitBlockThreshold(rateLimitProperties.getBlockThreshold())
                    .rateLimitCooldownSeconds(rateLimitProperties.getCooldownSeconds())
                    .rateLimitWarningCooldownSeconds(rateLimitProperties.getWarningCooldownSeconds())
                    .maxFailedLoginAttempts(bruteForceProperties.getMaxAttempts())
                    .lockoutDurationMinutes(bruteForceProperties.getDurationMinutes())
                    .build();
            return repository.save(defaultSetting);
        });

        return toDTO(setting);
    }

    @Override
    @Transactional
    public SecuritySettingDTO updateSettings(SecuritySettingDTO dto) {
        SecuritySetting setting = repository.findFirstByOrderByIdAsc().orElseGet(SecuritySetting::new);

        setting.setRateLimitEnabled(dto.getRateLimitEnabled());
        setting.setRateLimitWindowSeconds(dto.getRateLimitWindowSeconds());
        setting.setRateLimitWarningThreshold(dto.getRateLimitWarningThreshold());
        setting.setRateLimitBlockThreshold(dto.getRateLimitBlockThreshold());
        setting.setRateLimitCooldownSeconds(dto.getRateLimitCooldownSeconds());
        setting.setRateLimitWarningCooldownSeconds(dto.getRateLimitWarningCooldownSeconds());
        setting.setMaxFailedLoginAttempts(dto.getMaxFailedLoginAttempts());
        setting.setLockoutDurationMinutes(dto.getLockoutDurationMinutes());

        SecuritySetting saved = repository.save(setting);
        applyProperties(saved);

        if (!Boolean.TRUE.equals(saved.getRateLimitEnabled())) {
            rateLimitStorage.clearAll();
        }

        try {
            // Security configuration changes are relevant only to administrators, not all users.
            notificationPublisher.sendToRole("ADMIN", NotificationMessage.builder()
                    .type("SYSTEM_SETTINGS_UPDATED")
                    .title("Security Settings Updated")
                    .message("Platform security controls and rate limits have been updated.")
                    .severity(NotificationSeverity.INFO)
                    .metadata(Map.of(
                            "rateLimitEnabled", saved.getRateLimitEnabled(),
                            "maxFailedAttempts", saved.getMaxFailedLoginAttempts(),
                            "lockoutDurationMinutes", saved.getLockoutDurationMinutes()
                    ))
                    .build());
        } catch (Exception e) {
            log.warn("Failed to notify administrators about updated security settings", e);
        }

        return toDTO(saved);
    }

    private void applyProperties(SecuritySetting setting) {
        rateLimitProperties.setEnabled(setting.getRateLimitEnabled());
        rateLimitProperties.setWindowSeconds(setting.getRateLimitWindowSeconds());
        rateLimitProperties.setWarningThreshold(setting.getRateLimitWarningThreshold());
        rateLimitProperties.setBlockThreshold(setting.getRateLimitBlockThreshold());
        rateLimitProperties.setCooldownSeconds(setting.getRateLimitCooldownSeconds());
        rateLimitProperties.setWarningCooldownSeconds(setting.getRateLimitWarningCooldownSeconds());

        bruteForceProperties.setMaxAttempts(setting.getMaxFailedLoginAttempts());
        bruteForceProperties.setDurationMinutes(setting.getLockoutDurationMinutes());
    }

    private SecuritySettingDTO toDTO(SecuritySetting s) {
        return SecuritySettingDTO.builder()
                .id(s.getId())
                .rateLimitEnabled(s.getRateLimitEnabled())
                .rateLimitWindowSeconds(s.getRateLimitWindowSeconds())
                .rateLimitWarningThreshold(s.getRateLimitWarningThreshold())
                .rateLimitBlockThreshold(s.getRateLimitBlockThreshold())
                .rateLimitCooldownSeconds(s.getRateLimitCooldownSeconds())
                .rateLimitWarningCooldownSeconds(s.getRateLimitWarningCooldownSeconds())
                .maxFailedLoginAttempts(s.getMaxFailedLoginAttempts())
                .lockoutDurationMinutes(s.getLockoutDurationMinutes())
                .build();
    }
}
