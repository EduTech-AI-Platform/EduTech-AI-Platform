package fa.training.assessmentservice.config;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import fa.training.assessmentservice.security.MonolithProperties;
import fa.training.assessmentservice.security.PermissionResolver;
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
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Component
public class MonolithPermissionResolver implements PermissionResolver {

    private static final Logger log = LoggerFactory.getLogger(MonolithPermissionResolver.class);
    private static final int CACHE_SWEEP_THRESHOLD = 10_000;

    private final RestClient client;
    private final MonolithProperties properties;
    private final Clock clock;
    private final Map<Long, Entry> cache = new ConcurrentHashMap<>();

    @Autowired
    public MonolithPermissionResolver(MonolithProperties properties, Clock clock) {
        this(buildClient(properties), properties, clock);
    }

    MonolithPermissionResolver(RestClient client, MonolithProperties properties, Clock clock) {
        this.client = client;
        this.properties = properties;
        this.clock = clock;
    }

    @Override
    public Set<String> resolve(Long userId, String bearerToken) {
        Instant now = clock.instant();
        Entry cached = cache.get(userId);
        if (cached != null && now.isBefore(cached.loadedAt().plus(properties.cacheTtl()))) {
            return cached.codes();
        }
        try {
            Set<String> codes = fetch(bearerToken);
            cache.put(userId, new Entry(codes, now));
            sweepIfLarge(now);
            return codes;
        } catch (RuntimeException ex) {
            if (cached != null && now.isBefore(cached.loadedAt().plus(properties.staleTtl()))) {
                log.warn("Cannot refresh permissions of user {} ({}); using the cached ones", userId, ex.toString());
                return cached.codes();
            }
            log.warn("Cannot load permissions of user {} ({}); treating the user as having none", userId, ex.toString());
            return Set.of();
        }
    }

    private Set<String> fetch(String bearerToken) {
        AccessAnswer answer = client.get()
                .uri(properties.accessPath())
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + bearerToken)
                .retrieve()
                .body(AccessAnswer.class);
        if (answer == null || answer.data() == null) {
            throw new IllegalStateException("The user service answered without a data section");
        }
        Object field = answer.data().get(properties.permissionField());
        if (!(field instanceof Collection<?> items)) {
            throw new IllegalStateException("The user service answer has no list named " + properties.permissionField());
        }
        return items.stream()
                .filter(String.class::isInstance)
                .map(String.class::cast)
                .collect(Collectors.toUnmodifiableSet());
    }

    private void sweepIfLarge(Instant now) {
        if (cache.size() > CACHE_SWEEP_THRESHOLD) {
            cache.values().removeIf(entry -> !now.isBefore(entry.loadedAt().plus(properties.staleTtl())));
        }
    }

    private static RestClient buildClient(MonolithProperties properties) {
        HttpClient http = HttpClient.newBuilder().connectTimeout(properties.connectTimeout()).build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(properties.readTimeout());
        return RestClient.builder().baseUrl(properties.baseUrl()).requestFactory(factory).build();
    }

    private record Entry(Set<String> codes, Instant loadedAt) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record AccessAnswer(Map<String, Object> data) {
    }
}
