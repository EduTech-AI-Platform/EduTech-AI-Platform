package fa.training.assessmentservice.security;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.net.http.HttpClient;
import java.util.Locale;

@Component
public class MonolithTenantAuthorization {

    private static final String ADMIN_ROLE = "ADMIN";
    private static final String TEACHER_ROLE = "TEACHER";
    private static final String DEPARTMENT_PATH = "/api/departments/{id}";

    private final RestClient client;
    private final MonolithProperties properties;

    @Autowired
    public MonolithTenantAuthorization(MonolithProperties properties) {
        this(buildClient(properties), properties);
    }

    MonolithTenantAuthorization(RestClient client, MonolithProperties properties) {
        this.client = client;
        this.properties = properties;
    }

    public void assertCanAssign(CurrentActor actor, Long departmentId) {
        if (actor == null || departmentId == null) {
            throw new AccessDeniedException("A permitted department is required");
        }

        String token = currentBearerToken();
        if (hasRole(actor, ADMIN_ROLE)) {
            verifyDepartmentExists(token, departmentId);
            return;
        }

        if (!hasRole(actor, TEACHER_ROLE) || !teacherHasDepartmentScope(token, departmentId)) {
            throw new AccessDeniedException("The selected department is outside your access scope");
        }
    }

    private void verifyDepartmentExists(String token, Long departmentId) {
        try {
            client.get()
                    .uri(DEPARTMENT_PATH, departmentId)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientResponseException exception) {
            rethrowRemoteFailure(exception, "The selected department is not available to this account");
        } catch (RestClientException exception) {
            throw unavailable(exception);
        }
    }

    private boolean teacherHasDepartmentScope(String token, Long departmentId) {
        JsonNode response;
        try {
            response = client.get()
                    .uri(properties.accessPath())
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                    .retrieve()
                    .body(JsonNode.class);
        } catch (RestClientResponseException exception) {
            rethrowRemoteFailure(exception, "Unable to verify the user's department access");
            return false;
        } catch (RestClientException exception) {
            throw unavailable(exception);
        }

        JsonNode access = response != null && response.path("data").isObject()
                ? response.path("data") : response;
        JsonNode assignments = access == null ? null : access.path("roleAssignments");
        if (assignments == null || !assignments.isArray()) {
            return false;
        }

        for (JsonNode assignment : assignments) {
            String roleCode = assignment.path("roleCode").asText("");
            String scopeType = assignment.path("scopeType").asText("");
            JsonNode assignedDepartmentId = assignment.get("departmentId");
            if (TEACHER_ROLE.equals(normalizeRole(roleCode))
                    && "DEPARTMENT".equals(scopeType.toUpperCase(Locale.ROOT))
                    && assignedDepartmentId != null
                    && assignedDepartmentId.canConvertToLong()
                    && assignedDepartmentId.longValue() == departmentId) {
                return true;
            }
        }
        return false;
    }

    private String currentBearerToken() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication instanceof ActorAuthentication actorAuthentication
                && actorAuthentication.getCredentials() instanceof Jwt jwt
                && jwt.getTokenValue() != null && !jwt.getTokenValue().isBlank()) {
            return jwt.getTokenValue();
        }
        throw new AccessDeniedException("A valid access token is required");
    }

    private boolean hasRole(CurrentActor actor, String expectedRole) {
        return actor.roles().stream().anyMatch(role -> expectedRole.equals(normalizeRole(role)));
    }

    private String normalizeRole(String role) {
        String normalized = role == null ? "" : role.toUpperCase(Locale.ROOT);
        return normalized.startsWith("ROLE_") ? normalized.substring("ROLE_".length()) : normalized;
    }

    private void rethrowRemoteFailure(RestClientResponseException exception, String message) {
        if (exception.getStatusCode().is4xxClientError()) {
            throw new AccessDeniedException(message);
        }
        throw unavailable(exception);
    }

    private ResponseStatusException unavailable(Exception cause) {
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "Unable to verify department access with the user service", cause);
    }

    private static RestClient buildClient(MonolithProperties properties) {
        HttpClient http = HttpClient.newBuilder().connectTimeout(properties.connectTimeout()).build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(properties.readTimeout());
        return RestClient.builder().baseUrl(properties.baseUrl()).requestFactory(factory).build();
    }
}
