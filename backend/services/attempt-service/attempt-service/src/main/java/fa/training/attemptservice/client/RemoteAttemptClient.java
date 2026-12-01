package fa.training.attemptservice.client;

import fa.training.attemptservice.exception.AttemptServiceUnavailableException;
import fa.training.attemptservice.exception.ResourceNotFoundException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.UUID;

@Component
@ConditionalOnProperty(name = "app.attempt-service.mode", havingValue = "remote", matchIfMissing = true)
public class RemoteAttemptClient implements AttemptClient {

    private final RestClient restClient;

    public RemoteAttemptClient(
            RestClient.Builder builder,
            @Value("${app.attempt-service.base-url:http://localhost:7002}") String baseUrl
    ) {
        this.restClient = builder.baseUrl(baseUrl).build();
    }

    @Override
    public AttemptInfo getAttempt(Long attemptId) {
        try {
            AttemptInfo attempt = restClient.get()
                    .uri("/api/v1/attempts/{attemptId}", attemptId)
                    .retrieve()
                    .onStatus(HttpStatusCode::is4xxClientError, (request, response) -> {
                        if (response.getStatusCode().value() == 404) {
                            throw new ResourceNotFoundException("Attempt", "id", attemptId);
                        }
                        throw new AttemptServiceUnavailableException(
                                "Attempt service rejected the lookup request"
                        );
                    })
                    .onStatus(HttpStatusCode::is5xxServerError, (request, response) -> {
                        throw new AttemptServiceUnavailableException("Attempt service is unavailable");
                    })
                    .body(AttemptInfo.class);

            if (attempt == null || attempt.id() == null || attempt.assessmentId() == null
                    || attempt.status() == null) {
                throw new AttemptServiceUnavailableException(
                        "Attempt service returned an incomplete attempt response"
                );
            }
            return attempt;
        } catch (ResourceNotFoundException | AttemptServiceUnavailableException ex) {
            throw ex;
        } catch (RestClientException ex) {
            throw new AttemptServiceUnavailableException("Could not reach attempt service", ex);
        }
    }
}
