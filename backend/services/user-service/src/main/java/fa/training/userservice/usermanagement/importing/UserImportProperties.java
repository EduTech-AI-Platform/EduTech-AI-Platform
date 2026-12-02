package fa.training.userservice.usermanagement.importing;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.usermanagement.import")
public record UserImportProperties(int maxFileBytes, int maxRows) {
    public UserImportProperties {
        if (maxFileBytes <= 0 || maxRows <= 0) {
            throw new IllegalArgumentException("User import size limits must be positive");
        }
    }
}
