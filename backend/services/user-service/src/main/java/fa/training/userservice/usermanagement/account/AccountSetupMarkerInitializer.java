package fa.training.userservice.usermanagement.account;

import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import fa.training.userservice.usermanagement.rbac.user.UserStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;

/** Existing active accounts already had credentials before the setup marker was introduced. */
@Component @Order(5) @RequiredArgsConstructor
public class AccountSetupMarkerInitializer implements CommandLineRunner {
    private final UserRepository users;
    @Override @Transactional
    public void run(String... args) {
        users.findAll().stream().filter(u -> u.getAccountSetupCompletedAt() == null)
                .filter(u -> Boolean.TRUE.equals(u.getIsActive()))
                .filter(u -> u.getStatus() == UserStatus.ACTIVE || u.getStatus() == UserStatus.LOCKED)
                .forEach(u -> u.setAccountSetupCompletedAt(Instant.now()));
    }
}
