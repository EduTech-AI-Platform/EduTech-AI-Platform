package fa.training.userservice.system.auth.bruteforce;

import fa.training.userservice.base.redis.RedisService;
import fa.training.userservice.exception.ResourceNotFoundException;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import fa.training.userservice.usermanagement.rbac.user.UserStatus;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Optional;
import fa.training.userservice.usermanagement.account.UserAccountStateRules;

@Service
@FieldDefaults(level = AccessLevel.PRIVATE)
public class LoginAttemptServiceImpl implements LoginAttemptService {

    final UserRepository userRepository;
    final BruteForceProperties properties;
    final RedisService redisService;

    public LoginAttemptServiceImpl(UserRepository userRepository,
                                   BruteForceProperties properties,
                                   @Autowired(required = false) RedisService redisService) {
        this.userRepository = userRepository;
        this.properties = properties;
        this.redisService = redisService;
    }

    @Override
    @Transactional
    public boolean isBlocked(String email) {
        if (email == null || email.isBlank()) {
            return false;
        }

        String key = email.trim().toLowerCase();
        if (redisService != null && redisService.isBlocked("login:lockout:" + key)) {
            return true;
        }

        return userRepository.findByEmail(email)
                .map(this::checkAndHandleLockout)
                .orElse(false);
    }

    @Override
    @Transactional
    public LoginAttemptResult loginFailed(String email) {
        if (email == null || email.isBlank()) {
            return new LoginAttemptResult(false, 0, properties.getMaxAttempts(), null);
        }

        String key = email.trim().toLowerCase();
        int redisFailedCount = 0;
        if (redisService != null) {
            Long count = redisService.increment("login:attempts:" + key, Duration.ofMinutes(properties.getDurationMinutes()));
            if (count != null) {
                redisFailedCount = count.intValue();
                if (redisFailedCount >= properties.getMaxAttempts()) {
                    redisService.set("login:lockout:" + key, "LOCKED", Duration.ofMinutes(properties.getDurationMinutes()));
                }
            }
        }

        User user = userRepository.findByEmail(email).orElse(null);
        if (user == null || !(UserAccountStateRules.isLoginEligible(user)
                || (user.isPasswordChangeRequired() && UserAccountStateRules.canCompleteSetup(user)))) {
            int attempts = redisFailedCount > 0 ? redisFailedCount : 0;
            return new LoginAttemptResult(attempts >= properties.getMaxAttempts(), attempts, Math.max(0, properties.getMaxAttempts() - attempts), null);
        }

        if (user.getLockoutUntil() != null && LocalDateTime.now().isAfter(user.getLockoutUntil())) {
            resetUserLockout(user);
        }

        int newFailed = Math.max(user.getFailedAttempts() + 1, redisFailedCount);
        user.setFailedAttempts(newFailed);

        if (newFailed >= properties.getMaxAttempts()) {
            if (user.getStatus() != UserStatus.INVITED)
                UserAccountStateRules.apply(user, UserStatus.LOCKED);
            user.setLockoutUntil(LocalDateTime.now().plusMinutes(properties.getDurationMinutes()));
            userRepository.save(user);
            return new LoginAttemptResult(true, newFailed, 0, user.getLockoutUntil());
        }

        userRepository.save(user);
        return new LoginAttemptResult(false, newFailed, properties.getMaxAttempts() - newFailed, null);
    }

    @Override
    @Transactional
    public void loginSucceeded(String email) {
        if (email == null || email.isBlank()) {
            return;
        }

        String key = email.trim().toLowerCase();
        if (redisService != null) {
            redisService.delete("login:attempts:" + key);
            redisService.delete("login:lockout:" + key);
        }

        userRepository.findByEmail(email).ifPresent(user -> {
            if (user.getFailedAttempts() > 0 || user.getLockoutUntil() != null || user.getStatus() == UserStatus.LOCKED) {
                resetUserLockout(user);
                userRepository.save(user);
            }
        });
    }

    @Override
    @Transactional
    public void unlockUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        UserAccountStateRules.unlock(user);
        userRepository.save(user);

        if (redisService != null && user.getEmail() != null) {
            String key = user.getEmail().trim().toLowerCase();
            redisService.delete("login:attempts:" + key);
            redisService.delete("login:lockout:" + key);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public LoginAttemptResult getLockoutStatus(String email) {
        if (email == null || email.isBlank()) {
            return new LoginAttemptResult(false, 0, properties.getMaxAttempts(), null);
        }

        String key = email.trim().toLowerCase();
        if (redisService != null && redisService.isBlocked("login:lockout:" + key)) {
            return new LoginAttemptResult(true, properties.getMaxAttempts(), 0, LocalDateTime.now().plusMinutes(properties.getDurationMinutes()));
        }

        return userRepository.findByEmail(email)
                .map(user -> {
                    boolean blocked = user.getStatus() == UserStatus.LOCKED
                            || (user.getLockoutUntil() != null && LocalDateTime.now().isBefore(user.getLockoutUntil()));
                    int attemptsLeft = Math.max(0, properties.getMaxAttempts() - user.getFailedAttempts());
                    return new LoginAttemptResult(blocked, user.getFailedAttempts(), attemptsLeft, user.getLockoutUntil());
                })
                .orElseGet(() -> new LoginAttemptResult(false, 0, properties.getMaxAttempts(), null));
    }

    private boolean checkAndHandleLockout(User user) {
        if (user.getStatus() != UserStatus.LOCKED && !(user.isPasswordChangeRequired() && user.getStatus() == UserStatus.INVITED)) return false;
        if (user.getLockoutUntil() != null) {
            if (LocalDateTime.now().isBefore(user.getLockoutUntil())) {
                return true;
            }
            resetUserLockout(user);
            userRepository.save(user);
            return false;
        }
        return user.getStatus() == UserStatus.LOCKED;
    }

    private void resetUserLockout(User user) {
        user.setFailedAttempts(0);
        user.setLockoutUntil(null);
        if (user.getStatus() == UserStatus.LOCKED) {
            UserAccountStateRules.unlock(user);
        }
    }
}
