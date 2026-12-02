package fa.training.userservice.system.auth.token.refresh;

import fa.training.userservice.usermanagement.rbac.user.User;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jwt.Jwt;

public interface RefreshTokenService {

    Jwt decodeAccessToken(String token);

    String generateAccessToken(Authentication authentication, String refreshToken);

    String createRefreshToken(User user);

    String createRefreshToken(User user, boolean rememberMe);

    String createRefreshToken(User user, String deviceInfo, String ipAddress, boolean rememberMe);

    String createRefreshToken(User user, String deviceInfo, String ipAddress);

    RefreshToken verifyRefreshToken(String rawToken);

    String rotateRefreshToken(RefreshToken oldToken);

    void revokeRefreshToken(String rawToken);

    void revokeAllRefreshTokens(Long userId);
}
