package fa.training.assessmentservice.service.impl;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import fa.training.assessmentservice.config.GuestProperties;
import fa.training.assessmentservice.exception.GuestTokenUnavailableException;
import fa.training.assessmentservice.security.MonolithProperties;
import fa.training.assessmentservice.service.GuestTokenClient;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.net.http.HttpClient;
import java.time.Instant;

@Slf4j
@Component
public class MonolithGuestTokenClient implements GuestTokenClient {
    static final String TOKEN_HEADER = "X-Internal-Token";

    private final RestClient client;
    private final GuestProperties properties;

    @Autowired
    public MonolithGuestTokenClient(MonolithProperties monolith, GuestProperties properties) {
        this(buildClient(monolith), properties);
    }

    MonolithGuestTokenClient(RestClient client, GuestProperties properties) {
        this.client = client;
        this.properties = properties;
    }

    @Override
    public IssuedToken issue(Request request) {
        if (properties.internalToken() == null || properties.internalToken().isBlank()) {
            log.error("app.guest.internal-token is not configured, so guest tokens cannot be issued");
            throw new GuestTokenUnavailableException("The guest token service is not configured", null);
        }
        Envelope envelope;
        try {
            envelope = client.post()
                    .uri(properties.tokenPath())
                    .header(TOKEN_HEADER, properties.internalToken())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(new Body(request.participantId().toString(), request.assessmentId().toString(),
                            request.generation(), request.expiresAt().toString()))
                    .retrieve()
                    .body(Envelope.class);
        } catch (RestClientException ex) {
            log.error("The user service could not issue a guest token: {}", ex.toString());
            throw new GuestTokenUnavailableException("The guest token service is unavailable", ex);
        }
        Answer answer = envelope == null ? null : envelope.data();
        if (answer == null || answer.accessToken() == null || answer.accessToken().isBlank() || answer.expiresAt() == null) {
            log.error("The user service answered without a usable guest token");
            throw new GuestTokenUnavailableException("The guest token service answered without a token", null);
        }
        return new IssuedToken(answer.accessToken(), answer.expiresAt());
    }

    private static RestClient buildClient(MonolithProperties monolith) {
        HttpClient http = HttpClient.newBuilder().connectTimeout(monolith.connectTimeout()).build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(monolith.readTimeout());
        return RestClient.builder().baseUrl(monolith.baseUrl()).requestFactory(factory).build();
    }

    private record Body(String participantId, String assessmentId, int generation, String expiresAt) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record Envelope(Answer data) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record Answer(String accessToken, Instant expiresAt) {
    }
}
