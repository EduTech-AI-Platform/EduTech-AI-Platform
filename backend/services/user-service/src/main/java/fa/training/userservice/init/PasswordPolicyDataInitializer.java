package fa.training.userservice.init;

import fa.training.userservice.usermanagement.passwordpolicy.PasswordPolicy;
import fa.training.userservice.usermanagement.passwordpolicy.PasswordPolicyRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Slf4j
@Component
@Order(0)
@RequiredArgsConstructor
public class PasswordPolicyDataInitializer implements CommandLineRunner {

    private final PasswordPolicyRepository passwordPolicyRepository;

    @Override
    @Transactional
    public void run(String... args) {
        List<PasswordPolicy> policies = passwordPolicyRepository.findAll();
        if (policies.isEmpty()) {
            PasswordPolicy defaultPolicy = PasswordPolicy.builder()
                    .name("Default System Policy")
                    .minLength(8)
                    .maxLength(16)
                    .requireUppercase(true)
                    .requireLowercase(true)
                    .requireDigit(true)
                    .requireSpecialChar(true)
                    .build();
            defaultPolicy.setIsActive(true);
            passwordPolicyRepository.save(defaultPolicy);
            log.info("Initialized system password policy (min: 8, max: 16)");
        } else {
            PasswordPolicy primary = policies.get(0);
            primary.setMinLength(8);
            primary.setMaxLength(16);
            primary.setIsActive(true);
            passwordPolicyRepository.save(primary);

            // Clean up any extraneous test policies so only 1 exists
            if (policies.size() > 1) {
                for (int i = 1; i < policies.size(); i++) {
                    passwordPolicyRepository.delete(policies.get(i));
                }
                log.info("Cleaned up {} extraneous password policies", policies.size() - 1);
            }
        }
    }
}
