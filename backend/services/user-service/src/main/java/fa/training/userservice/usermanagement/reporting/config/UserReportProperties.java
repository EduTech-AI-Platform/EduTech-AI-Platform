package fa.training.userservice.usermanagement.reporting.config;

import jakarta.validation.constraints.Min;
import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;
import org.springframework.validation.annotation.Validated;

@Component @ConfigurationProperties("app.usermanagement.reports") @Validated @Getter @Setter
public class UserReportProperties {
    @Min(1) private int maxRows = 10000;
    @Min(1) private int maxPendingPerUser = 3;
    @Min(60) private long ttlSeconds = 86400;
    @Min(60) private long leaseSeconds = 600;
    @Min(1) private int maxAttempts = 3;
    @Min(1024) private long maxFileBytes = 52428800;
    private boolean workerEnabled = true;
    private String directory = System.getProperty("java.io.tmpdir") + "/starter-user-reports";
}
