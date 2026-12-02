package fa.training.userservice.usermanagement.passwordpolicy;

import fa.training.userservice.exception.BadRequestException;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PasswordPolicyServiceImpl implements PasswordPolicyService {

    PasswordPolicyMapper passwordPolicyMapper;
    PasswordPolicyRepository passwordPolicyRepository;

    private static final PasswordPolicyDTO DEFAULT_POLICY = PasswordPolicyDTO.builder()
            .name("Default System Policy")
            .minLength(8)
            .maxLength(16)
            .requireUppercase(true)
            .requireLowercase(true)
            .requireDigit(true)
            .requireSpecialChar(true)
            .build();

    @Override
    @Transactional(readOnly = true)
    public PasswordPolicyDTO getActivePolicy() {
        return passwordPolicyRepository.findFirstByIsActiveTrueOrderByIdAsc()
                .map(passwordPolicyMapper::toResponse)
                .orElse(DEFAULT_POLICY);
    }

    @Override
    public PasswordPolicyDTO updateActivePolicy(PasswordPolicyDTO request) {
        if (request.getMinLength() != null && request.getMaxLength() != null
                && request.getMinLength() > request.getMaxLength()) {
            throw new BadRequestException("Minimum length cannot be greater than maximum length");
        }

        PasswordPolicy policy = passwordPolicyRepository.findFirstByIsActiveTrueOrderByIdAsc()
                .orElseGet(() -> {
                    PasswordPolicy newPolicy = PasswordPolicy.builder()
                            .name("Default System Policy")
                            .minLength(8)
                            .maxLength(16)
                            .requireUppercase(true)
                            .requireLowercase(true)
                            .requireDigit(true)
                            .requireSpecialChar(true)
                            .build();
                    newPolicy.setIsActive(true);
                    return passwordPolicyRepository.save(newPolicy);
                });

        passwordPolicyMapper.update(policy, request);
        policy.setIsActive(true);
        PasswordPolicy saved = passwordPolicyRepository.save(policy);
        return passwordPolicyMapper.toResponse(saved);
    }

    @Override
    public void validatePassword(String rawPassword) {
        if (rawPassword == null || rawPassword.isBlank()) {
            throw new BadRequestException("Password cannot be empty");
        }

        PasswordPolicyDTO policy = getActivePolicy();
        List<String> errors = new ArrayList<>();

        int minLen = policy.getMinLength() != null ? policy.getMinLength() : 8;
        int maxLen = policy.getMaxLength() != null ? policy.getMaxLength() : 16;

        if (rawPassword.length() < minLen) {
            errors.add("must be at least " + minLen + " characters");
        }
        if (rawPassword.length() > maxLen) {
            errors.add("must not exceed " + maxLen + " characters");
        }
        if (Boolean.TRUE.equals(policy.getRequireUppercase()) && !rawPassword.matches(".*[A-Z].*")) {
            errors.add("must contain at least one uppercase letter (A-Z)");
        }
        if (Boolean.TRUE.equals(policy.getRequireLowercase()) && !rawPassword.matches(".*[a-z].*")) {
            errors.add("must contain at least one lowercase letter (a-z)");
        }
        if (Boolean.TRUE.equals(policy.getRequireDigit()) && !rawPassword.matches(".*[0-9].*")) {
            errors.add("must contain at least one digit (0-9)");
        }
        if (Boolean.TRUE.equals(policy.getRequireSpecialChar()) && !rawPassword.matches(".*[!@#$%^&*()_+\\-=\\[\\]{}|;:,.<>?].*")) {
            errors.add("must contain at least one special character (!@#$%^&*...)");
        }

        if (!errors.isEmpty()) {
            throw new BadRequestException("Password requirements not met: " + String.join(", ", errors));
        }
    }
}
