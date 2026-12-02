package fa.training.userservice.system.auth.bruteforce;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Getter
@Setter
@Component
@ConfigurationProperties(prefix = "security.lockout")
public class BruteForceProperties {
    private int maxAttempts = 5;
    private long durationMinutes = 15;
}
