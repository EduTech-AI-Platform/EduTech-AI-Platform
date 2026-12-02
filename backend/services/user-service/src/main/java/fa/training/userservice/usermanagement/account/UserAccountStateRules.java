package fa.training.userservice.usermanagement.account;

import fa.training.userservice.exception.AccountStateConflictException;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserStatus;
import java.time.Instant;
import java.time.LocalDateTime;

/** Account status is authoritative; isActive is maintained for existing API consumers. */
public final class UserAccountStateRules {
    private UserAccountStateRules() {}

    public static boolean isLoginEligible(User user) {
        return user != null && Boolean.TRUE.equals(user.getIsActive())
                && (user.getStatus() == UserStatus.ACTIVE || user.getStatus() == UserStatus.LOCKED);
    }

    public static boolean isLocked(User user) {
        if (user == null) return false;
        if (user.getStatus() == UserStatus.LOCKED && user.getLockoutUntil() == null) return true;
        return user.getLockoutUntil() != null && !user.getLockoutUntil().isBefore(LocalDateTime.now());
    }

    public static boolean canCompleteSetup(User user) {
        return user != null && user.getStatus() == UserStatus.INVITED
                && !Boolean.TRUE.equals(user.getIsActive()) && user.getAccountSetupCompletedAt() == null;
    }

    public static void completeSetup(User user) {
        if (!canCompleteSetup(user)) throw new AccountStateConflictException("Account setup is not allowed in the current state");
        user.setAccountSetupCompletedAt(Instant.now());
        user.setPasswordChangeRequired(false);
        user.setTemporaryPasswordExpiresAt(null);
        apply(user, UserStatus.ACTIVE);
    }

    public static void apply(User user, UserStatus status) {
        user.setStatus(status);
        user.setIsActive(status == UserStatus.ACTIVE || status == UserStatus.LOCKED);
        if (status != UserStatus.LOCKED) {
            user.setFailedAttempts(0);
            user.setLockoutUntil(null);
        }
    }

    public static void unlock(User user) {
        if (!isLoginEligible(user) || (user.getStatus() != UserStatus.LOCKED && user.getStatus() != UserStatus.ACTIVE))
            throw new AccountStateConflictException("Only a locked or active account can have login attempts reset");
        apply(user, UserStatus.ACTIVE);
    }
}
