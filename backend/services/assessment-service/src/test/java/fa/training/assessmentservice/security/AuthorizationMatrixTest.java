package fa.training.assessmentservice.security;

import fa.training.assessmentservice.db.PostgresIntegrationTest;
import fa.training.assessmentservice.support.FixedClockConfig;
import fa.training.assessmentservice.support.TestActors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.TestSecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;

import static fa.training.assessmentservice.support.TestActors.CREATE;
import static fa.training.assessmentservice.support.TestActors.DELETE;
import static fa.training.assessmentservice.support.TestActors.EXPORT;
import static fa.training.assessmentservice.support.TestActors.IMPORT;
import static fa.training.assessmentservice.support.TestActors.READ;
import static fa.training.assessmentservice.support.TestActors.TAKE;
import static fa.training.assessmentservice.support.TestActors.UPDATE;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;

@SpringBootTest
@AutoConfigureMockMvc
@Import(FixedClockConfig.class)
class AuthorizationMatrixTest extends PostgresIntegrationTest {

    private static final Set<String> ATTEMPT_ROUTES_PREFIXES = Set.of("/api/v1/attempts", "/api/v1/assessment/{assessmentId}/attempts");
    private static final Set<String> PUBLIC_ROUTES = Set.of("/api/v1/guest/enter");

    @Autowired
    MockMvc mvc;
    @Autowired
    RequestMappingHandlerMapping handlerMapping;

    @AfterEach
    void signOut() {
        TestSecurityContextHolder.clearContext();
    }

    record Route(HttpMethod method, String path) {
        @Override
        public String toString() {
            return method + " " + path;
        }
    }

    @Test
    void everyAuthoringRouteIsClosedToAnonymousAndToRolesWithoutPermissions() throws Exception {
        List<Route> routes = authoringRoutes();
        assertTrue(routes.size() > 40, "expected the real routes of the service, found " + routes.size());

        List<String> failures = new ArrayList<>();
        for (Route route : routes) {
            TestSecurityContextHolder.clearContext();
            int anonymous = call(route, null);
            int onlyRoles = call(route, TestActors.build(7L, null, null, Set.of("ADMIN", "TEACHER"), Set.of()));
            int student = call(route, TestActors.student(7L));
            int guest = call(route, TestActors.guest(UUID.randomUUID(), UUID.randomUUID()));
            if (anonymous != 401) failures.add(route + " anonymous -> " + anonymous);
            if (onlyRoles != 403) failures.add(route + " roles only -> " + onlyRoles);
            if (student != 403) failures.add(route + " student -> " + student);
            if (guest != 403) failures.add(route + " guest -> " + guest);
        }
        assertTrue(failures.isEmpty(), String.join("\n", failures));
    }

    @Test
    void everyAuthoringRouteIsOpenToAHolderOfAllPermissions() throws Exception {
        List<String> failures = new ArrayList<>();
        for (Route route : authoringRoutes()) {
            int status = call(route, TestActors.user(7L, "ANY_ROLE_NAME", TestActors.ALL));
            if (status == 401 || status == 403) {
                failures.add(route + " -> " + status);
            }
        }
        assertTrue(failures.isEmpty(), String.join("\n", failures));
    }

    @Test
    void eachPermissionOpensOnlyItsOwnKindOfRoute() throws Exception {
        String id = UUID.randomUUID().toString();
        Route list = new Route(HttpMethod.GET, "/api/v1/questions");
        Route create = new Route(HttpMethod.POST, "/api/v1/questions");
        Route publish = new Route(HttpMethod.POST, "/api/v1/assessment/" + id + "/publish");
        Route replace = new Route(HttpMethod.PUT, "/api/v1/questions/" + id);
        Route remove = new Route(HttpMethod.DELETE, "/api/v1/questions/" + id);
        Route export = new Route(HttpMethod.GET, "/api/v1/questions/export");
        Route importFile = new Route(HttpMethod.POST, "/api/v1/questions/import");
        List<Route> all = List.of(list, create, publish, replace, remove, export, importFile);

        assertOpensOnly(READ, all, list);
        assertOpensOnly(CREATE, all, create);
        assertOpensOnly(UPDATE, all, publish, replace);
        assertOpensOnly(DELETE, all, remove);
        assertOpensOnly(EXPORT, all, export);
        assertOpensOnly(IMPORT, all, importFile);
        assertOpensOnly(TAKE, all);
    }

    private void assertOpensOnly(String permission, List<Route> all, Route... allowed) throws Exception {
        Set<Route> expected = Set.of(allowed);
        for (Route route : all) {
            TestSecurityContextHolder.clearContext();
            int status = call(route, TestActors.user(7L, "CUSTOM_ROLE", Set.of(permission)));
            boolean open = status != 403 && status != 401;
            assertTrue(open == expected.contains(route), permission + " on " + route + " -> " + status);
        }
    }

    private int call(Route route, org.springframework.security.core.Authentication token) throws Exception {
        MockHttpServletRequestBuilder builder = request(route.method(), route.path());
        if (route.method() == HttpMethod.POST || route.method() == HttpMethod.PUT || route.method() == HttpMethod.PATCH) {
            builder.contentType(MediaType.APPLICATION_JSON).content("{}");
        }
        if (token != null) {
            builder.with(authentication(token));
        }
        return mvc.perform(builder).andReturn().getResponse().getStatus();
    }

    private List<Route> authoringRoutes() {
        Set<Route> routes = new TreeSet<>(java.util.Comparator.comparing(Route::toString));
        for (RequestMappingInfo info : handlerMapping.getHandlerMethods().keySet()) {
            if (info.getPathPatternsCondition() == null) {
                continue;
            }
            for (String pattern : info.getPathPatternsCondition().getPatternValues()) {
                if (!pattern.startsWith("/api/v1/") || PUBLIC_ROUTES.contains(pattern)
                        || ATTEMPT_ROUTES_PREFIXES.stream().anyMatch(pattern::startsWith)) {
                    continue;
                }
                for (RequestMethod method : info.getMethodsCondition().getMethods()) {
                    routes.add(new Route(HttpMethod.valueOf(method.name()), pattern.replaceAll("\\{[^}]*}", UUID.randomUUID().toString())));
                }
            }
        }
        assertFalse(routes.isEmpty());
        return new ArrayList<>(routes);
    }
}
