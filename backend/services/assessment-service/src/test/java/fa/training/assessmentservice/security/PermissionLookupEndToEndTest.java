package fa.training.assessmentservice.security;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jose.jwk.source.ImmutableJWKSet;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import fa.training.assessmentservice.db.PostgresIntegrationTest;
import fa.training.assessmentservice.support.FixedClockConfig;
import fa.training.assessmentservice.support.MutableClock;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.Collectors;

import static fa.training.assessmentservice.support.FixedClockConfig.START;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

@SpringBootTest
@AutoConfigureMockMvc
@Import({FixedClockConfig.class, PermissionLookupEndToEndTest.RealTokens.class})
class PermissionLookupEndToEndTest extends PostgresIntegrationTest {

    private static final RSAKey KEY = newKey();
    private static final FakeUserService USER_SERVICE = FakeUserService.start();
    private static final AtomicLong NEXT_USER = new AtomicLong(1000);

    @DynamicPropertySource
    static void userService(DynamicPropertyRegistry registry) {
        registry.add("app.security.monolith.base-url", USER_SERVICE::url);
    }

    @TestConfiguration
    static class RealTokens {

        @Bean
        @Primary
        JwtDecoder testJwtDecoder() throws JOSEException {
            return NimbusJwtDecoder.withPublicKey(KEY.toRSAPublicKey()).build();
        }
    }

    @Autowired
    MockMvc mvc;
    @Autowired
    MutableClock clock;

    @BeforeEach
    void reset() {
        clock.advance(Duration.between(clock.instant(), START));
        USER_SERVICE.reset();
    }

    @Test
    void aRoleInventedAtRuntimeWorksWithoutAnyCodeChange() throws Exception {
        long user = NEXT_USER.incrementAndGet();
        USER_SERVICE.grant(user, List.of("ASSESSMENT_READ"), List.of("ASSESSMENT_READ"));
        String token = userToken(user, "ASSISTANT");

        int read = status(get("/api/v1/questions"), token);
        assertNotEquals(401, read);
        assertNotEquals(403, read);
        assertEquals(403, status(post("/api/v1/questions").contentType(MediaType.APPLICATION_JSON).content("{}"), token));
        assertEquals(403, status(delete("/api/v1/questions/{id}", UUID.randomUUID()), token));
    }

    @Test
    void permissionsOfADepartmentScopedAssignmentDoNotOpenTheExamServices() throws Exception {
        long user = NEXT_USER.incrementAndGet();
        USER_SERVICE.grant(user, List.of("ASSESSMENT_READ"), List.of("ASSESSMENT_READ", "ASSESSMENT_UPDATE"));
        String token = userToken(user, "DEPARTMENT_MANAGER");

        assertEquals(403, status(put("/api/v1/questions/{id}", UUID.randomUUID())
                .contentType(MediaType.APPLICATION_JSON).content("{}"), token));
    }

    @Test
    void theAnswerIsCachedAndAChangeShowsUpWhenTheCacheExpires() throws Exception {
        long user = NEXT_USER.incrementAndGet();
        USER_SERVICE.grant(user, List.of("ASSESSMENT_READ"), List.of("ASSESSMENT_READ"));
        String token = userToken(user, "TEACHER");

        assertNotEquals(403, status(get("/api/v1/questions"), token));
        assertNotEquals(403, status(get("/api/v1/questions"), token));
        assertEquals(1, USER_SERVICE.calls());

        USER_SERVICE.grant(user, List.of(), List.of());
        assertNotEquals(403, status(get("/api/v1/questions"), token));
        clock.advance(Duration.ofSeconds(61));
        assertEquals(403, status(get("/api/v1/questions"), token));
        assertEquals(2, USER_SERVICE.calls());
    }

    @Test
    void whenTheUserServiceIsDownKnownUsersKeepWorkingForAWhileAndStrangersGetNothing() throws Exception {
        long known = NEXT_USER.incrementAndGet();
        long stranger = NEXT_USER.incrementAndGet();
        USER_SERVICE.grant(known, List.of("ASSESSMENT_READ"), List.of("ASSESSMENT_READ"));
        String knownToken = userToken(known, "TEACHER");
        assertNotEquals(403, status(get("/api/v1/questions"), knownToken));

        USER_SERVICE.down(true);
        clock.advance(Duration.ofMinutes(2));
        assertNotEquals(403, status(get("/api/v1/questions"), knownToken));
        assertEquals(403, status(get("/api/v1/questions"), userToken(stranger, "TEACHER")));

        clock.advance(Duration.ofMinutes(10));
        assertEquals(403, status(get("/api/v1/questions"), knownToken));
    }

    @Test
    void takingAnExamNeedsTheTakePermissionFromTheUserService() throws Exception {
        long student = NEXT_USER.incrementAndGet();
        long reader = NEXT_USER.incrementAndGet();
        USER_SERVICE.grant(student, List.of("ASSESSMENT_TAKE"), List.of("ASSESSMENT_TAKE"));
        USER_SERVICE.grant(reader, List.of("ASSESSMENT_READ"), List.of("ASSESSMENT_READ"));
        UUID assessment = UUID.randomUUID();

        assertEquals(404, status(get("/api/v1/assessment/{id}/attempts/mine", assessment), userToken(student, "STUDENT")));
        assertEquals(403, status(get("/api/v1/assessment/{id}/attempts/mine", assessment), userToken(reader, "STUDENT")));
    }

    @Test
    void answeringAndSubmittingNeverNeedTheUserService() throws Exception {
        USER_SERVICE.down(true);
        String token = userToken(NEXT_USER.incrementAndGet(), "STUDENT");
        String body = "{\"answers\":[{\"questionId\":\"" + UUID.randomUUID() + "\",\"selectedOptionIds\":[],\"text\":null}]}";

        assertEquals(404, status(put("/api/v1/attempts/{id}/answers", UUID.randomUUID())
                .contentType(MediaType.APPLICATION_JSON).content(body), token));
        assertEquals(404, status(post("/api/v1/attempts/{id}/submit", UUID.randomUUID()), token));
        assertEquals(0, USER_SERVICE.calls());
    }

    @Test
    void aGuestNeverTriggersALookup() throws Exception {
        String token = guestToken(UUID.randomUUID(), UUID.randomUUID());

        assertEquals(403, status(get("/api/v1/questions"), token));
        assertEquals(0, USER_SERVICE.calls());
    }

    private int status(MockHttpServletRequestBuilder request, String token) throws Exception {
        return mvc.perform(request.header("Authorization", "Bearer " + token)).andReturn().getResponse().getStatus();
    }

    private static String userToken(long userId, String role) {
        return sign(JwtClaimsSet.builder().subject("user-" + userId).claim("uid", userId).claim("roles", List.of(role)));
    }

    private static String guestToken(UUID participantId, UUID assessmentId) {
        return sign(JwtClaimsSet.builder().subject("guest").claim("roles", List.of("GUEST"))
                .claim("pid", participantId.toString()).claim("aid", assessmentId.toString()));
    }

    private static String sign(JwtClaimsSet.Builder claims) {
        Instant now = Instant.now();
        JwtClaimsSet set = claims.issuer("rbac-api").issuedAt(now).expiresAt(now.plus(Duration.ofHours(1))).build();
        NimbusJwtEncoder encoder = new NimbusJwtEncoder(new ImmutableJWKSet<>(new JWKSet(KEY)));
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(SignatureAlgorithm.RS256).build(), set)).getTokenValue();
    }

    private static RSAKey newKey() {
        try {
            return new RSAKeyGenerator(2048).keyID("test-key").generate();
        } catch (JOSEException ex) {
            throw new IllegalStateException(ex);
        }
    }

    static final class FakeUserService {

        private final HttpServer server;
        private final JwtDecoder decoder;
        private final Map<Long, List<String>> globalCodes = new ConcurrentHashMap<>();
        private final Map<Long, List<String>> allCodes = new ConcurrentHashMap<>();
        private final AtomicInteger calls = new AtomicInteger();
        private volatile boolean down;

        private FakeUserService(HttpServer server, JwtDecoder decoder) {
            this.server = server;
            this.decoder = decoder;
        }

        static FakeUserService start() {
            try {
                HttpServer server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
                FakeUserService fake = new FakeUserService(server, NimbusJwtDecoder.withPublicKey(KEY.toRSAPublicKey()).build());
                server.createContext("/api/me/access", fake::handle);
                server.start();
                return fake;
            } catch (IOException | JOSEException ex) {
                throw new IllegalStateException(ex);
            }
        }

        String url() {
            return "http://localhost:" + server.getAddress().getPort();
        }

        int calls() {
            return calls.get();
        }

        void down(boolean value) {
            down = value;
        }

        void grant(long userId, List<String> global, List<String> all) {
            globalCodes.put(userId, global);
            allCodes.put(userId, all);
        }

        void reset() {
            globalCodes.clear();
            allCodes.clear();
            calls.set(0);
            down = false;
        }

        private void handle(HttpExchange exchange) throws IOException {
            calls.incrementAndGet();
            try (exchange) {
                if (down) {
                    exchange.sendResponseHeaders(503, -1);
                    return;
                }
                String header = exchange.getRequestHeaders().getFirst("Authorization");
                long userId;
                try {
                    userId = ((Number) decoder.decode(header.substring("Bearer ".length())).getClaim("uid")).longValue();
                } catch (RuntimeException ex) {
                    exchange.sendResponseHeaders(401, -1);
                    return;
                }
                String json = """
                        {"status":200,"message":"OK","data":{"roleCodes":["X"],"permissionCodes":%s,"globalPermissionCodes":%s,
                        "roleAssignments":[],"menuGroups":[]}}
                        """.formatted(array(allCodes.get(userId)), array(globalCodes.get(userId)));
                byte[] body = json.getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, body.length);
                exchange.getResponseBody().write(body);
            }
        }

        private static String array(List<String> codes) {
            List<String> safe = codes == null ? List.of() : codes;
            return safe.stream().map(code -> "\"" + code + "\"").collect(Collectors.joining(",", "[", "]"));
        }
    }
}
