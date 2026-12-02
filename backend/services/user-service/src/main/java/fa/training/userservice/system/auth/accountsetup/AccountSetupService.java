package fa.training.userservice.system.auth.accountsetup;

import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.system.auth.token.onetime.OneTimeToken;
import fa.training.userservice.system.auth.token.onetime.OneTimeTokenService;
import fa.training.userservice.usermanagement.passwordpolicy.PasswordPolicyService;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import fa.training.userservice.usermanagement.rbac.user.UserStatus;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import fa.training.userservice.exception.AccountStateConflictException;
import fa.training.userservice.usermanagement.account.UserAccountStateRules;
import fa.training.userservice.usermanagement.account.UserAccountStateService;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AccountSetupService {

    OneTimeTokenService oneTimeTokenService;
    UserRepository userRepository;
    PasswordEncoder passwordEncoder;
    PasswordPolicyService passwordPolicyService;
    UserAccountStateService accountStates;

    @Transactional(readOnly = true)
    public boolean isTokenValid(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return false;
        }
        try {
            OneTimeToken token = oneTimeTokenService.verifyOneTimeToken(
                    rawToken,
                    OneTimeToken.TokenType.ACCOUNT_SETUP
            );
            return UserAccountStateRules.canCompleteSetup(token.getUser());
        } catch (BadRequestException | AccountStateConflictException exception) {
            return false;
        }
    }

    @Transactional
    public void completeSetup(String rawToken, String password, String confirmPassword) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new BadRequestException("The setup link is invalid or has expired");
        }
        if (!password.equals(confirmPassword)) {
            throw new BadRequestException("Password confirmation does not match");
        }
        passwordPolicyService.validatePassword(password);

        OneTimeToken token = oneTimeTokenService.verifyOneTimeToken(
                rawToken,
                OneTimeToken.TokenType.ACCOUNT_SETUP
        );
        User user = accountStates.completeSetup(token.getUser().getId());
        user.setPasswordHash(passwordEncoder.encode(password));
        userRepository.save(user);
        oneTimeTokenService.markUsed(token);
    }
}
