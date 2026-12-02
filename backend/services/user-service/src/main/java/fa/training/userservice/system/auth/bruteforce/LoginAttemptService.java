package fa.training.userservice.system.auth.bruteforce;

public interface LoginAttemptService {

    boolean isBlocked(String email);

    LoginAttemptResult loginFailed(String email);

    void loginSucceeded(String email);

    void unlockUser(Long userId);

    LoginAttemptResult getLockoutStatus(String email);
}
