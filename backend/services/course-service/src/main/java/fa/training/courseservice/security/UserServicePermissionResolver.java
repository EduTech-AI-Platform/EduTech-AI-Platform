package fa.training.courseservice.security;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.net.http.HttpClient;
import java.time.Clock;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Component
public class UserServicePermissionResolver implements PermissionResolver {

    private static final Logger log = LoggerFactory.getLogger(UserServicePermissionResolver.class);
    private static final int CACHE_SWEEP_THRESHOLD = 10_000;

    private final RestClient client;
    private final UserServiceProperties properties;
    private final Clock clock;
    private final Map<Long, Entry> cache = new ConcurrentHashMap<>();

    @Autowired
    public UserServicePermissionResolver(UserServiceProperties properties, Clock clock) {
        this(buildClient(properties), properties, clock);
    }

    UserServicePermissionResolver(RestClient client, UserServiceProperties properties, Clock clock) {
        this.client = client;
        this.properties = properties;
        this.clock = clock;
    }

    @Override
    public Set<String> resolve(Long userId, String bearerToken) {
        return resolveAccess(userId, bearerToken).permissionCodes();
    }

    public AccessSnapshot resolveAccess(Long userId, String bearerToken) {
        if (userId == null || bearerToken == null || bearerToken.isBlank()) {
            return AccessSnapshot.EMPTY;
        }
        Instant now = clock.instant();
        Entry cached = cache.get(userId);
        if (cached != null && now.isBefore(cached.loadedAt().plus(properties.cacheTtl()))) {
            return cached.snapshot();
        }
        try {
            AccessSnapshot snapshot = fetch(bearerToken);
            cache.put(userId, new Entry(snapshot, now));
            sweepIfLarge(now);
            return snapshot;
        } catch (RuntimeException ex) {
            if (cached != null && now.isBefore(cached.loadedAt().plus(properties.staleTtl()))) {
                log.warn("Cannot refresh access for user {} ({}); using cached snapshot", userId, ex.getMessage());
                return cached.snapshot();
            }
            log.warn("Cannot load access for user {} ({}); treating as empty", userId, ex.getMessage());
            return AccessSnapshot.EMPTY;
        }
    }

    @SuppressWarnings("unchecked")
    private AccessSnapshot fetch(String bearerToken) {
        AccessAnswer answer = client.get()
                .uri(properties.accessPath())
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + bearerToken)
                .retrieve()
                .body(AccessAnswer.class);
        if (answer == null || answer.data() == null) {
            return AccessSnapshot.EMPTY;
        }
        Set<String> permissionCodes = extractStringSet(answer.data().get(properties.permissionField()));
        Set<String> globalPermissionCodes = extractStringSet(answer.data().get("globalPermissionCodes"));
        Set<Long> departmentIds = extractDepartmentIds(answer.data().get("roleAssignments"));
        return new AccessSnapshot(permissionCodes, globalPermissionCodes, departmentIds);
    }

    private Set<String> extractStringSet(Object field) {
        if (!(field instanceof Collection<?> items)) {
            return Set.of();
        }
        return items.stream()
                .filter(String.class::isInstance)
                .map(String.class::cast)
                .collect(Collectors.toUnmodifiableSet());
    }

    private Set<Long> extractDepartmentIds(Object field) {
        if (!(field instanceof Collection<?> items)) {
            return Set.of();
        }
        return items.stream()
                .filter(Map.class::isInstance)
                .map(m -> ((Map<?, ?>) m).get("departmentId"))
                .filter(Number.class::isInstance)
                .map(n -> ((Number) n).longValue())
                .collect(Collectors.toUnmodifiableSet());
    }

    private void sweepIfLarge(Instant now) {
        if (cache.size() > CACHE_SWEEP_THRESHOLD) {
            cache.values().removeIf(entry -> !now.isBefore(entry.loadedAt().plus(properties.staleTtl())));
        }
    }

    private static RestClient buildClient(UserServiceProperties properties) {
        HttpClient http = HttpClient.newBuilder().connectTimeout(properties.connectTimeout()).build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(properties.readTimeout());
        return RestClient.builder().baseUrl(properties.baseUrl()).requestFactory(factory).build();
    }

    public record AccessSnapshot(Set<String> permissionCodes, Set<String> globalPermissionCodes, Set<Long> departmentIds) {
        public static final AccessSnapshot EMPTY = new AccessSnapshot(Set.of(), Set.of(), Set.of());
    }

    private record Entry(AccessSnapshot snapshot, Instant loadedAt) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record AccessAnswer(Map<String, Object> data) {}
}
