package fa.training.assessmentservice.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties(prefix = "app.invitations")
public record InvitationProperties(@DefaultValue("http://localhost:5173") String publicBaseUrl) {

    public String joinLink(String token) {
        String base = publicBaseUrl.endsWith("/")
                ? publicBaseUrl.substring(0, publicBaseUrl.length() - 1)
                : publicBaseUrl;
        return base + "/join/" + token;
    }
}
