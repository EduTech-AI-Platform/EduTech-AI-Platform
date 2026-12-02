package fa.training.userservice.system.auth.token.onetime;

import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.system.auth.util.TokenUtil;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.experimental.NonFinal;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class OneTimeTokenServiceImpl implements OneTimeTokenService {

    OneTimeTokenRepository oneTimeTokenRepository;

    @NonFinal
    @Value("${jwt.password-one-time-token.duration}")
    long oneTimeExpirationSeconds;

    @NonFinal
    @Value("${jwt.account-setup-token.duration}")
    long accountSetupExpirationSeconds;

    @NonFinal
    @Value("${jwt.temporary-password-setup-token.duration:300}")
    long temporarySetupExpirationSeconds;

    @Override
    @Transactional
    public String createOneTimeToken(User user, OneTimeToken.TokenType type) {
        // Resending an invitation replaces older unused links, so only the newest setup email remains valid.
        oneTimeTokenRepository.deleteUnusedByUserAndType(user.getId(), type);
        String rawToken = UUID.randomUUID().toString();

        OneTimeToken token = OneTimeToken.builder()
                .tokenHash(TokenUtil.hash(rawToken))
                .user(user)
                .type(type)
                .expiryDate(Instant.now().plusSeconds(
                        type == OneTimeToken.TokenType.TEMPORARY_PASSWORD_SETUP
                                ? temporarySetupExpirationSeconds
                                : type == OneTimeToken.TokenType.ACCOUNT_SETUP
                                ? accountSetupExpirationSeconds
                                : oneTimeExpirationSeconds
                ))
                .used(false)
                .build();

        oneTimeTokenRepository.save(token);

        return rawToken;
    }

    @Override
    public OneTimeToken verifyOneTimeToken(String rawToken, OneTimeToken.TokenType type) {
        String hash = TokenUtil.hash(rawToken);

        OneTimeToken token = oneTimeTokenRepository
                .findByTokenHashAndType(hash, type)
                .orElseThrow(() -> new BadRequestException("Invalid token"));

        if (token.isUsed()) {
            throw new BadRequestException("Token already used");
        }

        if (token.getExpiryDate().isBefore(Instant.now())) {
            throw new BadRequestException("Token expired");
        }

        return token;
    }

    @Override
    public void markUsed(OneTimeToken token) {
        token.setUsed(true);
        oneTimeTokenRepository.save(token);
    }
}
