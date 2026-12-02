package fa.training.userservice.usermanagement.abuse.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Data
@Configuration
@ConfigurationProperties(prefix = "app.security.rate-limit")
public class RateLimitProperties {

    private boolean enabled = true;
    private int windowSeconds = 60;
    private int warningThreshold = 60;
    private int blockThreshold = 120;
    private int cooldownSeconds = 120;
    private int warningCooldownSeconds = 30;
}
