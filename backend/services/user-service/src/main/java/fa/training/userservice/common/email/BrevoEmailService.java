package fa.training.userservice.common.email;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

@Slf4j
@Service
public class BrevoEmailService {

    private final String apiKey;
    private final String apiUrl;
    private final String senderEmail;
    private final String senderName;
    private final boolean enabled;
    private final RestClient restClient;

    @Autowired
    public BrevoEmailService(
            @Value("${brevo.api-key:}") String apiKey,
            @Value("${brevo.api-url:https://api.brevo.com/v3/smtp/email}") String apiUrl,
            @Value("${brevo.sender.email:${app.mail.from:}}") String senderEmail,
            @Value("${brevo.sender.name:FAMS}") String senderName,
            @Value("${brevo.enabled:true}") boolean enabled,
            RestClient.Builder restClientBuilder
    ) {
        this(apiKey, apiUrl, senderEmail, senderName, enabled, buildRestClient(restClientBuilder));
    }

    public BrevoEmailService(
            String apiKey,
            String apiUrl,
            String senderEmail,
            String senderName,
            boolean enabled,
            RestClient restClient
    ) {
        this.apiKey = apiKey != null ? apiKey.trim() : "";
        this.apiUrl = apiUrl != null && !apiUrl.isBlank() ? apiUrl.trim() : "https://api.brevo.com/v3/smtp/email";
        this.senderEmail = senderEmail != null ? senderEmail.trim() : "";
        this.senderName = senderName != null && !senderName.isBlank() ? senderName.trim() : "FAMS";
        this.enabled = enabled;
        this.restClient = restClient != null ? restClient : RestClient.builder().build();
    }

    private static RestClient buildRestClient(RestClient.Builder restClientBuilder) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(10000);
        factory.setReadTimeout(15000);
        RestClient.Builder builder = restClientBuilder != null ? restClientBuilder : RestClient.builder();
        return builder.requestFactory(factory).build();
    }

    public boolean isConfigured() {
        return enabled && !apiKey.isEmpty() && !senderEmail.isEmpty();
    }

    public void sendHtml(String to, String subject, String htmlContent) {
        if (!isConfigured()) {
            throw new EmailDeliveryException("Brevo email service is not configured or disabled");
        }

        Map<String, Object> payload = Map.of(
                "sender", Map.of("name", senderName, "email", senderEmail),
                "to", List.of(Map.of("email", to)),
                "subject", subject,
                "htmlContent", htmlContent
        );

        try {
            var response = restClient.post()
                    .uri(apiUrl)
                    .header("api-key", apiKey)
                    .header(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .toBodilessEntity();

            if (response.getStatusCode().is2xxSuccessful()) {
                log.info("Brevo email sent successfully to {}", to);
            } else {
                throw new EmailDeliveryException("Brevo returned non-2xx status: " + response.getStatusCode());
            }
        } catch (HttpStatusCodeException ex) {
            String errorBody = ex.getResponseBodyAsString();
            log.error("Brevo API returned error status {}: {}", ex.getStatusCode(), errorBody);
            throw new EmailDeliveryException("Brevo API error (" + ex.getStatusCode() + "): " + errorBody, ex);
        } catch (EmailDeliveryException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("Failed to send email via Brevo to {}: {}", to, ex.getMessage());
            throw new EmailDeliveryException("Brevo email delivery failed: " + ex.getMessage(), ex);
        }
    }
}

