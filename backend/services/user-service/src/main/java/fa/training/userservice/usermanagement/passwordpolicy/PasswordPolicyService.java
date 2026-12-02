package fa.training.userservice.usermanagement.passwordpolicy;

public interface PasswordPolicyService {

    PasswordPolicyDTO getActivePolicy();

    PasswordPolicyDTO updateActivePolicy(PasswordPolicyDTO request);

    void validatePassword(String rawPassword);
}
