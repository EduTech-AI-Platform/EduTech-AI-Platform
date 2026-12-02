package fa.training.userservice.usermanagement.importing;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(UserImportProperties.class)
public class UserImportConfiguration { }
