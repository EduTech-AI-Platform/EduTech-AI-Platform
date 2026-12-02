package fa.training.userservice.system.auth.verify;

import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.common.email.EmailService;
import fa.training.userservice.system.auth.token.onetime.OneTimeToken;
import fa.training.userservice.system.auth.token.onetime.OneTimeTokenService;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import jakarta.transaction.Transactional;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.experimental.NonFinal;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.Map;
import fa.training.userservice.exception.AccountStateConflictException;
import fa.training.userservice.usermanagement.account.UserAccountStateRules;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class VerificationServiceImpl implements VerificationService {

    OneTimeTokenService oneTimeTokenService;
    UserRepository userRepository;
    EmailService emailService;

    private static final String VERIFICATION_EMAIL = "email/verification_email";
    private static final String RESET_PASSWORD_EMAIL = "email/reset_password_email";

    @NonFinal
    @Value("${app.backend-domain}")
    String backendUrl;

    @NonFinal
    @Value("${app.frontend-domain}")
    String frontendUrl;

    @Override
    public void sendEmailVerification(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new BadRequestException("User with email " + email + " not found"));

        String token = oneTimeTokenService.createOneTimeToken(user, OneTimeToken.TokenType.EMAIL_VERIFY);

        String verificationLink = String.format("%s/verify?token=%s", backendUrl, token);

        sendVerificationEmail(user.getEmail(), user.getFullName(), verificationLink);
    }

    @Override
    public void resendVerification(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new BadRequestException("User with email " + email + " not found"));

        if (user.getIsActive()) {
            throw new BadRequestException("User with email " + email + " is already active");
        }

        sendEmailVerification(user.getEmail());
    }

    @Override
    @Transactional
    public boolean verifyEmail(String rawToken) {

        OneTimeToken token = oneTimeTokenService.verifyOneTimeToken(rawToken, OneTimeToken.TokenType.EMAIL_VERIFY);
        User user = token.getUser();
        // Verification proves email ownership; only ACCOUNT_SETUP may activate an invited account.
        if (!UserAccountStateRules.canCompleteSetup(user)) {
            throw new AccountStateConflictException("Email verification cannot change this account state");
        }
        oneTimeTokenService.markUsed(token);
        return true;
    }

    @Override
    public void sendForgotPassword(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new BadRequestException("User with email " + email + " not found"));

        if (!user.getIsActive()) {
            throw new BadRequestException("User with email " + email + " is not active");
        }

        String token = oneTimeTokenService.createOneTimeToken(user, OneTimeToken.TokenType.RESET_PASSWORD);

        String verificationLink = String.format("%s/forgot-password?token=%s", frontendUrl, token);

        sendResetPasswordMail(user.getEmail(), user.getFullName(), verificationLink);
    }

    public void sendVerificationEmail(String to, String username, String verificationLink) {
        emailService.sendTemplate(
                to,
                "Verify Email",
                VERIFICATION_EMAIL,
                Map.of("username", username, "verificationLink", verificationLink)
        );
        log.info("Verification email sent to {}", to);
    }

    public void sendResetPasswordMail(String to, String username, String resetLink) {
        emailService.sendTemplate(
                to,
                "Reset Password",
                RESET_PASSWORD_EMAIL,
                Map.of("username", username, "resetLink", resetLink)
        );
        log.info("Verification email sent to {}", to);
    }

}
