package fa.training.courseservice.usermanagement.integration;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

@Slf4j
@Component
public class UserDirectoryClient {

    private final RestClient restClient;
    private final String internalToken;

    public UserDirectoryClient(
            @Value("${app.security.user-service.base-url:http://localhost:5020}") String baseUrl,
            @Value("${app.internal.token:local-dev-token}") String internalToken
    ) {
        this.restClient = RestClient.builder().baseUrl(baseUrl).build();
        this.internalToken = internalToken;
    }

    public Optional<UserSummary> findUserById(Long id) {
        if (id == null) return Optional.empty();
        try {
            UserSummary user = restClient.get()
                    .uri("/api/internal/users/{id}", id)
                    .header("X-Internal-Token", internalToken)
                    .retrieve()
                    .body(UserSummary.class);
            return Optional.ofNullable(user);
        } catch (Exception ex) {
            log.warn("Unable to lookup user {} from user-service: {}", id, ex.getMessage());
            return Optional.empty();
        }
    }

    public Map<Long, UserSummary> findUsersByIds(Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) return Map.of();
        try {
            String uri = UriComponentsBuilder.fromPath("/api/internal/users/batch")
                    .queryParam("ids", ids)
                    .toUriString();
            List<UserSummary> list = restClient.get()
                    .uri(uri)
                    .header("X-Internal-Token", internalToken)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
            if (list == null) return Map.of();
            return list.stream().collect(Collectors.toMap(UserSummary::id, Function.identity(), (a, b) -> a));
        } catch (Exception ex) {
            log.warn("Unable to batch lookup users from user-service: {}", ex.getMessage());
            return Map.of();
        }
    }

    public Optional<TraineeSummary> findTraineeById(Long id) {
        if (id == null) return Optional.empty();
        try {
            TraineeSummary trainee = restClient.get()
                    .uri("/api/internal/users/trainees/{id}", id)
                    .header("X-Internal-Token", internalToken)
                    .retrieve()
                    .body(TraineeSummary.class);
            return Optional.ofNullable(trainee);
        } catch (Exception ex) {
            log.warn("Unable to lookup trainee {} from user-service: {}", id, ex.getMessage());
            return Optional.empty();
        }
    }

    public Optional<TraineeSummary> findTraineeByUserId(Long userId) {
        if (userId == null) return Optional.empty();
        try {
            TraineeSummary trainee = restClient.get()
                    .uri("/api/internal/users/trainees/by-user/{userId}", userId)
                    .header("X-Internal-Token", internalToken)
                    .retrieve()
                    .body(TraineeSummary.class);
            return Optional.ofNullable(trainee);
        } catch (Exception ex) {
            log.warn("Unable to lookup trainee by userId {} from user-service: {}", userId, ex.getMessage());
            return Optional.empty();
        }
    }

    public Optional<TraineeSummary> findTraineeByCode(String code) {
        if (code == null || code.isBlank()) return Optional.empty();
        try {
            TraineeSummary trainee = restClient.get()
                    .uri("/api/internal/users/trainees/by-code/{code}", code)
                    .header("X-Internal-Token", internalToken)
                    .retrieve()
                    .body(TraineeSummary.class);
            return Optional.ofNullable(trainee);
        } catch (Exception ex) {
            log.warn("Unable to lookup trainee by code {} from user-service: {}", code, ex.getMessage());
            return Optional.empty();
        }
    }

    public Optional<TraineeSummary> findTraineeByEmail(String email) {
        if (email == null || email.isBlank()) return Optional.empty();
        try {
            String uri = UriComponentsBuilder.fromPath("/api/internal/users/trainees/by-email")
                    .queryParam("email", email)
                    .toUriString();
            TraineeSummary trainee = restClient.get()
                    .uri(uri)
                    .header("X-Internal-Token", internalToken)
                    .retrieve()
                    .body(TraineeSummary.class);
            return Optional.ofNullable(trainee);
        } catch (Exception ex) {
            log.warn("Unable to lookup trainee by email {} from user-service: {}", email, ex.getMessage());
            return Optional.empty();
        }
    }

    public Map<Long, TraineeSummary> findTraineesByIds(Collection<Long> ids) {
        if (ids == null || ids.isEmpty()) return Map.of();
        try {
            String uri = UriComponentsBuilder.fromPath("/api/internal/users/trainees/batch")
                    .queryParam("ids", ids)
                    .toUriString();
            List<TraineeSummary> list = restClient.get()
                    .uri(uri)
                    .header("X-Internal-Token", internalToken)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
            if (list == null) return Map.of();
            return list.stream().collect(Collectors.toMap(TraineeSummary::id, Function.identity(), (a, b) -> a));
        } catch (Exception ex) {
            log.warn("Unable to batch lookup trainees from user-service: {}", ex.getMessage());
            return Map.of();
        }
    }

    public Optional<DepartmentSummary> findDepartmentById(Long id) {
        if (id == null) return Optional.empty();
        try {
            DepartmentSummary dept = restClient.get()
                    .uri("/api/internal/users/departments/{id}", id)
                    .header("X-Internal-Token", internalToken)
                    .retrieve()
                    .body(DepartmentSummary.class);
            return Optional.ofNullable(dept);
        } catch (Exception ex) {
            log.warn("Unable to lookup department {} from user-service: {}", id, ex.getMessage());
            return Optional.empty();
        }
    }

    public record UserSummary(
            Long id,
            String userCode,
            String email,
            String firstName,
            String lastName,
            String fullName,
            String account,
            String avatarUrl,
            Boolean isActive,
            List<String> roleCodes
    ) {}

    public record TraineeSummary(
            Long id,
            String userCode,
            String traineeCode,
            String email,
            String firstName,
            String lastName,
            String fullName,
            String account,
            String phone,
            String academicStatus,
            Boolean isActive
    ) {}

    public record DepartmentSummary(
            Long id,
            String code,
            String name,
            Boolean isActive
    ) {}
}
