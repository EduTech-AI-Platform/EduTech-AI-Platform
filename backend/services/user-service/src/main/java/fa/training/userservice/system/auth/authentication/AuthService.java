package fa.training.userservice.system.auth.authentication;

import fa.training.userservice.system.auth.authentication.dto.request.LoginRequest;
import fa.training.userservice.system.auth.authentication.dto.request.ResetPasswordRequest;
import fa.training.userservice.system.auth.authentication.dto.request.TokenRequest;
import fa.training.userservice.system.auth.authentication.dto.response.AuthenticationResponse;
import fa.training.userservice.system.auth.twofactor.dto.TwoFactorLoginRequest;

public interface AuthService {

    AuthenticationResponse login(LoginRequest request);

    AuthenticationResponse verifyTwoFactorLogin(TwoFactorLoginRequest request);

    AuthenticationResponse loginWithGoogle(String email, String firstName, String lastName);

    AuthenticationResponse refresh(TokenRequest request);

    void logout(TokenRequest request);
 
    void resetPassword(ResetPasswordRequest request);

    AuthenticationResponse getCurrentUser(org.springframework.security.core.Authentication authentication);
}
