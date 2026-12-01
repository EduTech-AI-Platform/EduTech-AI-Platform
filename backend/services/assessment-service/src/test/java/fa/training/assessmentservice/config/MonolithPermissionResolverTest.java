package fa.training.assessmentservice.config;

import fa.training.assessmentservice.security.MonolithProperties;
import fa.training.assessmentservice.support.MutableClock;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.time.Instant;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class MonolithPermissionResolverTest {

    private final MutableClock clock = new MutableClock(Instant.parse("2026-11-01T08:00:00Z"));
    private MonolithProperties properties = properties("globalPermissionCodes");
    private MockRestServiceServer server;
    private MonolithPermissionResolver resolver;

    @BeforeEach
    void setUp() {
        build(properties);
    }

    private void build(MonolithProperties given) {
        properties = given;
        RestClient.Builder builder = RestClient.builder().baseUrl(properties.baseUrl());
        server = MockRestServiceServer.bindTo(builder).build();
        resolver = new MonolithPermissionResolver(builder.build(), properties, clock);
    }

    private static MonolithProperties properties(String field) {
        return new MonolithProperties("http://monolith.test", "/api/me/access", field,
                Duration.ofSeconds(60), Duration.ofMinutes(10), Duration.ofSeconds(1), Duration.ofSeconds(2));
    }

    private static String answer(String globalCodes, String allCodes) {
        return """
                {"status":200,"message":"OK","data":{
                  "roleCodes":["TEACHER"],
                  "permissionCodes":[%s],
                  "globalPermissionCodes":[%s],
                  "roleAssignments":[{"roleCode":"TEACHER","scopeType":"GLOBAL","departmentId":null,"departmentName":null}],
                  "menuGroups":[{"id":1,"name":"Exam","modules":[]}]
                }}
                """.formatted(allCodes, globalCodes);
    }

    private void expectAnswer(String globalCodes, String allCodes) {
        server.expect(requestTo("http://monolith.test/api/me/access"))
                .andRespond(withSuccess(answer(globalCodes, allCodes), MediaType.APPLICATION_JSON));
    }

    @Test
    void readsTheGlobalCodesAndForwardsTheCallersOwnToken() {
        server.expect(requestTo("http://monolith.test/api/me/access"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header("Authorization", "Bearer token-of-user-1"))
                .andRespond(withSuccess(answer("\"ASSESSMENT_READ\"", "\"ASSESSMENT_READ\",\"ASSESSMENT_UPDATE\""),
                        MediaType.APPLICATION_JSON));

        assertEquals(Set.of("ASSESSMENT_READ"), resolver.resolve(1L, "token-of-user-1"));
        server.verify();
    }

    @Test
    void theListToReadIsConfigurable() {
        build(properties("permissionCodes"));
        expectAnswer("\"ASSESSMENT_READ\"", "\"ASSESSMENT_READ\",\"ASSESSMENT_UPDATE\"");

        assertEquals(Set.of("ASSESSMENT_READ", "ASSESSMENT_UPDATE"), resolver.resolve(1L, "t"));
    }

    @Test
    void anAnswerIsReusedWhileItIsFreshAndRefreshedAfterTheTtl() {
        expectAnswer("\"ASSESSMENT_READ\"", "");
        expectAnswer("\"ASSESSMENT_READ\",\"ASSESSMENT_UPDATE\"", "");

        assertEquals(Set.of("ASSESSMENT_READ"), resolver.resolve(1L, "t"));
        clock.advance(Duration.ofSeconds(59));
        assertEquals(Set.of("ASSESSMENT_READ"), resolver.resolve(1L, "t"));
        clock.advance(Duration.ofSeconds(2));
        assertEquals(Set.of("ASSESSMENT_READ", "ASSESSMENT_UPDATE"), resolver.resolve(1L, "t"));
        server.verify();
    }

    @Test
    void everyUserHasHisOwnEntry() {
        expectAnswer("\"ASSESSMENT_READ\"", "");
        expectAnswer("\"ASSESSMENT_TAKE\"", "");

        assertEquals(Set.of("ASSESSMENT_READ"), resolver.resolve(1L, "t1"));
        assertEquals(Set.of("ASSESSMENT_TAKE"), resolver.resolve(2L, "t2"));
        assertEquals(Set.of("ASSESSMENT_READ"), resolver.resolve(1L, "t1"));
        server.verify();
    }

    @Test
    void whenTheUserServiceFailsTheLastKnownAnswerIsUsedUntilItIsTooOld() {
        expectAnswer("\"ASSESSMENT_READ\"", "");
        server.expect(requestTo("http://monolith.test/api/me/access")).andRespond(withServerError());
        server.expect(requestTo("http://monolith.test/api/me/access")).andRespond(withServerError());

        assertEquals(Set.of("ASSESSMENT_READ"), resolver.resolve(1L, "t"));
        clock.advance(Duration.ofMinutes(2));
        assertEquals(Set.of("ASSESSMENT_READ"), resolver.resolve(1L, "t"));
        clock.advance(Duration.ofMinutes(9));
        assertEquals(Set.of(), resolver.resolve(1L, "t"));
        server.verify();
    }

    @Test
    void anUnknownUserGetsNothingWhenTheUserServiceFailsAndTheNextCallTriesAgain() {
        server.expect(requestTo("http://monolith.test/api/me/access")).andRespond(withServerError());
        expectAnswer("\"ASSESSMENT_READ\"", "");

        assertEquals(Set.of(), resolver.resolve(1L, "t"));
        assertEquals(Set.of("ASSESSMENT_READ"), resolver.resolve(1L, "t"));
        server.verify();
    }

    @Test
    void anAnswerWithoutTheExpectedListCountsAsAFailure() {
        server.expect(requestTo("http://monolith.test/api/me/access"))
                .andRespond(withSuccess("{\"status\":200,\"message\":\"OK\",\"data\":{\"roleCodes\":[]}}", MediaType.APPLICATION_JSON));
        server.expect(requestTo("http://monolith.test/api/me/access"))
                .andRespond(withSuccess("{\"status\":200}", MediaType.APPLICATION_JSON));

        assertEquals(Set.of(), resolver.resolve(1L, "t"));
        assertEquals(Set.of(), resolver.resolve(2L, "t"));
        server.verify();
    }
}
