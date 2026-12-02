package fa.training.userservice.system.auth.verify;

public interface VerificationService {

    void sendEmailVerification(String email);

    boolean verifyEmail(String token);

    void sendForgotPassword(String email);

    void resendVerification(String email);

}
