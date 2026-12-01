package org.example.gradingservice;

import org.example.gradingservice.config.*;
import org.example.gradingservice.controller.ReviewAuthController;
import org.example.gradingservice.helper.*;
import org.example.gradingservice.security.ReviewJwtConverter;
import org.example.gradingservice.service.impl.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Import;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import java.util.Set;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(ReviewAuthController.class)
@ActiveProfiles("dev")
@TestPropertySource(properties={"app.review.auth.enabled=true","app.review.auth.active-tenants=122",
        "app.review.auth.accounts.3.tenant-id=122","app.review.dev-seed.enabled=true","app.review.dev-assignment-seed.enabled=true"})
@Import({SecurityConfig.class,ReviewAuthConfig.class,ReviewAuthProperties.class,ReviewJwtConverter.class,
        ReviewPermissionGuard.class,ReviewReadIntegrationConfig.class,ReviewAssignmentIntegrationConfig.class,
        DevReviewFixtures.class,DevReviewDataSeeder.class})
class ReviewDevRealAuthTest {
    @Autowired private MockMvc mvc;
    @Autowired private ApplicationContext context;
    @MockitoBean private JwtDecoder decoder;
    @MockitoBean private ReviewAuthAccessClient access;
    @BeforeEach void token() {
        when(decoder.decode("valid")).thenReturn(Jwt.withTokenValue("valid").header("alg","RS256").claim("uid",3L).claim("type","AccessToken").build());
        when(decoder.decode("invalid")).thenThrow(new BadJwtException("Invalid test token"));
        when(access.globalPermissions("valid")).thenReturn(Set.of("REVIEW_READ"));
    }
    @Test void devProfileUsesVerifiedAuthAndNeverCreatesFixtureOrSeeder() throws Exception {
        assertThat(context.getBeansOfType(DevReviewFixtures.class)).isEmpty();
        assertThat(context.getBeansOfType(DevReviewDataSeeder.class)).isEmpty();
        mvc.perform(get("/api/v1/answer-reviews/me").header("Authorization","Bearer valid").header("X-Dev-User",DevReviewFixtures.ALICE.toString()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.authUserId").value(3))
                .andExpect(jsonPath("$.tenantId").value(122))
                .andExpect(jsonPath("$.userId").value(ReviewAuthIdentity.reviewerId(122L,3L).toString()));
    }
    @Test void devImpersonationHeaderAndInvalidTokenCannotBypassAuth() throws Exception {
        mvc.perform(get("/api/v1/answer-reviews/me").header("X-Dev-User",DevReviewFixtures.ALICE.toString())).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/answer-reviews/me").header("Authorization","Bearer invalid")).andExpect(status().isUnauthorized());
    }
}
