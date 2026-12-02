package fa.training.userservice.system.auth.accountsetup;

import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.system.auth.token.onetime.OneTimeToken;
import fa.training.userservice.system.auth.token.onetime.OneTimeTokenService;
import fa.training.userservice.usermanagement.account.UserAccountStateRules;
import fa.training.userservice.usermanagement.account.UserAccountStateService;
import fa.training.userservice.usermanagement.passwordpolicy.PasswordPolicyService;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import org.springframework.security.authentication.BadCredentialsException;

@Service
@RequiredArgsConstructor
public class TemporaryPasswordSetupService {
    private final OneTimeTokenService tokens;
    private final UserRepository users;
    private final UserAccountStateService accountStates;
    private final PasswordEncoder passwords;
    private final PasswordPolicyService policy;

    private void assertEligible(User user) {
        if (!user.isPasswordChangeRequired() || !UserAccountStateRules.canCompleteSetup(user)
                || user.getTemporaryPasswordExpiresAt() == null
                || !user.getTemporaryPasswordExpiresAt().isAfter(Instant.now()))
            throw new BadRequestException("Initial password expired or account unavailable. Contact an administrator for a setup invitation.");
        if (user.getLockoutUntil() != null && user.getLockoutUntil().isAfter(LocalDateTime.now()))
            throw new BadRequestException("Account is temporarily locked. Please try again later.");
    }

    @Transactional
    public String begin(Long userId, String initialPassword) {
        User locked = users.lockForSessionChange(userId)
                .orElseThrow(() -> new BadRequestException("Account unavailable"));
        if (!passwords.matches(initialPassword, locked.getPasswordHash()))
            throw new BadCredentialsException("Invalid email or password");
        // Serialize issuance with setup completion and concurrent logins.
        assertEligible(locked);
        return tokens.createOneTimeToken(locked, OneTimeToken.TokenType.TEMPORARY_PASSWORD_SETUP);
    }

    @Transactional(readOnly = true)
    public void verify(String rawToken) {
        assertEligible(token(rawToken).getUser());
    }

    @Transactional
    public void complete(String rawToken, String password, String confirmation) {
        OneTimeToken token = token(rawToken);
        User user = users.lockForSessionChange(token.getUser().getId())
                .orElseThrow(() -> new BadRequestException("Account unavailable"));
        tokens.verifyOneTimeToken(rawToken, OneTimeToken.TokenType.TEMPORARY_PASSWORD_SETUP);
        assertEligible(user);
        if (password == null || !password.equals(confirmation))
            throw new BadRequestException("Password confirmation does not match");
        policy.validatePassword(password);
        if (password.getBytes(StandardCharsets.UTF_8).length > 72)
            throw new BadRequestException("Password must not exceed 72 UTF-8 bytes");
        if (passwords.matches(password, user.getPasswordHash()))
            throw new BadRequestException("Choose a password different from the initial password");
        accountStates.completeSetup(user.getId());
        user.setPasswordHash(passwords.encode(password));
        users.save(user);
        tokens.markUsed(token);
    }

    private OneTimeToken token(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) throw new BadRequestException("The setup session is missing or expired. Sign in again.");
        return tokens.verifyOneTimeToken(rawToken, OneTimeToken.TokenType.TEMPORARY_PASSWORD_SETUP);
    }
}
