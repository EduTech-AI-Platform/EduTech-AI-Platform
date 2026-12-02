package fa.training.userservice.usermanagement.notification;

import fa.training.userservice.common.email.EmailService;
import fa.training.userservice.system.auth.token.onetime.OneTimeToken;
import fa.training.userservice.system.auth.token.onetime.OneTimeTokenService;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import lombok.AccessLevel;
import lombok.experimental.FieldDefaults;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;

import java.util.Map;
import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.usermanagement.account.UserAccountStateRules;

@Service
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class UserAccountEmailService {

    private static final String ACCOUNT_SETUP_TEMPLATE = "email/usermanagement/account_setup_invitation";

    fa.training.userservice.usermanagement.account.TemporaryPasswordService temporaryPasswordService;
    EmailService emailService;
    OneTimeTokenService oneTimeTokenService;
    UserRepository userRepository;
    String frontendUrl;
    long setupTokenDurationSeconds;

    public UserAccountEmailService(
            EmailService emailService,
            OneTimeTokenService oneTimeTokenService,
            UserRepository userRepository,
            fa.training.userservice.usermanagement.account.TemporaryPasswordService temporaryPasswordService,
            @Value("${app.frontend-domain}") String frontendUrl,
            @Value("${jwt.account-setup-token.duration}") long setupTokenDurationSeconds
    ) {
        this.temporaryPasswordService = temporaryPasswordService;
        this.emailService = emailService;
        this.oneTimeTokenService = oneTimeTokenService;
        this.userRepository = userRepository;
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");
        this.setupTokenDurationSeconds = setupTokenDurationSeconds;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void sendAccountCreated(UserAccountCreatedEvent event) {
        User user = userRepository.findById(event.userId())
                .orElseThrow(() -> new IllegalStateException("Created user was not found"));
        if (!UserAccountStateRules.canCompleteSetup(user))
            throw new BadRequestException("Only invited accounts can receive setup invitations");
        if (user.isPasswordChangeRequired()) {
            String password = temporaryPasswordService.forInvitation(user);
            emailService.sendTemplate(user.getEmail(), "Your FAMS account login details",
                    "email/usermanagement/temporary_account_invitation",
                    Map.of("fullName", user.getFullName(), "email", user.getEmail(),
                            "temporaryPassword", password, "loginUrl", frontendUrl + "/login",
                            "expiresAt", user.getTemporaryPasswordExpiresAt().atZone(java.time.ZoneId.of("Asia/Ho_Chi_Minh"))
                                    .format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm 'GMT+7'"))));
            return;
        }
        // Compatibility for invitations created before temporary-password onboarding.
        String token = oneTimeTokenService.createOneTimeToken(user, OneTimeToken.TokenType.ACCOUNT_SETUP);
        String setupUrl = frontendUrl + "/set-password?token=" + token;

        emailService.sendTemplate(
                event.email(),
                "Set up your FAMS account",
                ACCOUNT_SETUP_TEMPLATE,
                Map.of(
                        "fullName", event.fullName(),
                        "setupUrl", setupUrl,
                        "expiryHours", Math.max(1, (setupTokenDurationSeconds + 3599) / 3600)
                )
        );
    }
}
