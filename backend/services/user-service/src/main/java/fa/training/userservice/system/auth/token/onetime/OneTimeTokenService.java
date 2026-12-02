package fa.training.userservice.system.auth.token.onetime;

import fa.training.userservice.usermanagement.rbac.user.User;

public interface OneTimeTokenService {

    String createOneTimeToken(User user, OneTimeToken.TokenType type);

    OneTimeToken verifyOneTimeToken(String rawToken, OneTimeToken.TokenType type);

    void markUsed(OneTimeToken token);
}
