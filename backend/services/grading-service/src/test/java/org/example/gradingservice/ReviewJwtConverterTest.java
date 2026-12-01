package org.example.gradingservice;

import org.example.gradingservice.config.ReviewAuthProperties;
import org.example.gradingservice.dto.ReviewAuthenticatedPrincipal;
import org.example.gradingservice.enums.ReviewPermission;
import org.example.gradingservice.helper.ReviewAuthIdentity;
import org.example.gradingservice.security.ReviewJwtConverter;
import org.example.gradingservice.service.impl.ReviewAuthAccessClient;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.jwt.Jwt;
import java.util.Set;
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class ReviewJwtConverterTest {
    private final ReviewAuthProperties properties = new ReviewAuthProperties();
    private final ReviewAuthAccessClient access = mock(ReviewAuthAccessClient.class);
    private final org.springframework.mock.env.MockEnvironment environment = new org.springframework.mock.env.MockEnvironment();
    private final ReviewJwtConverter converter = new ReviewJwtConverter(properties,access,environment);
    private Jwt jwt(Long uid,String type,Long tenant) {
        Jwt.Builder token = Jwt.withTokenValue("verified-token").header("alg","RS256").claim("uid",uid).claim("type",type).claim("roles",Set.of("ADMIN"));
        if (tenant != null) token.claim("tenantId",tenant);
        return token.build();
    }
    private void membership() {
        properties.setActiveTenants(Set.of(122L));
        ReviewAuthProperties.Account account = new ReviewAuthProperties.Account();account.setTenantId(122L);
        properties.getAccounts().put(3L,account);
    }
    @Test void mapsVerifiedNumericAccountToStableTenantScopedIdentityWithoutRoleEscalation() {
        membership();when(access.globalPermissions("verified-token")).thenReturn(Set.of("REVIEW_READ","REVIEW_SUBMIT"));
        ReviewAuthenticatedPrincipal principal = (ReviewAuthenticatedPrincipal) converter.convert(jwt(3L,"AccessToken",null)).getPrincipal();
        assertThat(principal.getAuthUserId()).isEqualTo(3L);assertThat(principal.getTenantId()).isEqualTo(122L);
        assertThat(principal.getUserId()).isEqualTo(ReviewAuthIdentity.reviewerId(122L,3L));
        assertThat(principal.getUserId()).isNotEqualTo(ReviewAuthIdentity.reviewerId(1L,3L));
        assertThat(principal.getPermissions()).containsExactlyInAnyOrder(ReviewPermission.READ,ReviewPermission.SUBMIT);
        assertThat(principal.getAssignableAssessmentIds()).isEmpty();
    }
    @Test void rejectsMissingMembershipInactiveTenantAndContradictorySignedTenant() {
        assertThatThrownBy(() -> converter.convert(jwt(3L,"AccessToken",null))).isInstanceOf(OAuth2AuthenticationException.class);
        membership();properties.setActiveTenants(Set.of());
        assertThatThrownBy(() -> converter.convert(jwt(3L,"AccessToken",null))).isInstanceOf(OAuth2AuthenticationException.class);
        properties.setActiveTenants(Set.of(122L));
        assertThatThrownBy(() -> converter.convert(jwt(3L,"AccessToken",13L))).isInstanceOf(OAuth2AuthenticationException.class);
        verifyNoInteractions(access);
    }
    @Test void rejectsGuestAndInvalidAccountBeforeFetchingPermissions() {
        membership();
        assertThatThrownBy(() -> converter.convert(jwt(3L,"GuestToken",null))).isInstanceOf(OAuth2AuthenticationException.class);
        assertThatThrownBy(() -> converter.convert(jwt(-1L,"AccessToken",null))).isInstanceOf(OAuth2AuthenticationException.class);
        verifyNoInteractions(access);
    }
    @Test void configuredMappingRequiresCurrentAuthCodeAndDoesNotCreateGlobalScope() {
        membership();properties.getPermissionCodes().put(ReviewPermission.READ,Set.of("ASSESSMENT_READ"));
        when(access.globalPermissions("verified-token")).thenReturn(Set.of("ASSESSMENT_READ"),Set.of());
        ReviewAuthenticatedPrincipal first = (ReviewAuthenticatedPrincipal)converter.convert(jwt(3L,"AccessToken",null)).getPrincipal();
        ReviewAuthenticatedPrincipal second = (ReviewAuthenticatedPrincipal)converter.convert(jwt(3L,"AccessToken",null)).getPrincipal();
        assertThat(first.getPermissions()).containsExactly(ReviewPermission.READ);assertThat(second.getPermissions()).isEmpty();
        verify(access,times(2)).globalPermissions("verified-token");
    }
    @Test void devWorkflowAccessRequiresDevAndExplicitUserAndPreservesAssessmentScope() {
        membership();
        UUID assessment = UUID.fromString("e0121220-0000-4000-8000-000000000100");
        properties.getAccounts().get(3L).setAssessmentIds(Set.of(assessment));
        properties.setDevWorkflowUsers(Set.of(3L));
        when(access.globalPermissions("verified-token")).thenReturn(Set.of());
        ReviewAuthenticatedPrincipal normal = (ReviewAuthenticatedPrincipal) converter.convert(jwt(3L,"AccessToken",null)).getPrincipal();
        assertThat(normal.getPermissions()).isEmpty();
        environment.setActiveProfiles("dev");
        ReviewAuthenticatedPrincipal demo = (ReviewAuthenticatedPrincipal) converter.convert(jwt(3L,"AccessToken",null)).getPrincipal();
        assertThat(demo.getPermissions()).containsExactlyInAnyOrder(ReviewPermission.values());
        assertThat(demo.getAssignableAssessmentIds()).containsExactly(assessment);
        properties.setDevWorkflowUsers(Set.of(1L));
        ReviewAuthenticatedPrincipal excluded = (ReviewAuthenticatedPrincipal) converter.convert(jwt(3L,"AccessToken",null)).getPrincipal();
        assertThat(excluded.getPermissions()).isEmpty();
        assertThatThrownBy(() -> converter.convert(jwt(1L,"AccessToken",null))).isInstanceOf(OAuth2AuthenticationException.class);
    }
    private ReviewAuthProperties.Account studentBinding() {
        membership();
        ReviewAuthProperties.Account account = properties.getAccounts().remove(3L);
        account.setAssessmentIds(Set.of(UUID.fromString("e0121220-0000-4000-8000-000000000100")));
        account.setDevParticipantId(UUID.fromString("e0121220-0000-4000-8000-000000000211"));
        properties.getAccounts().put(2L,account);
        when(access.globalPermissions("verified-token")).thenReturn(Set.of("ASSESSMENT_TAKE","REVIEW_MODERATE","REVIEW_ASSIGN"));
        return account;
    }
    @Test void explicitStudentBindingUsesExistingParticipantButNeverTeacherPermissions() {
        ReviewAuthProperties.Account account = studentBinding();
        environment.setActiveProfiles("dev","local-demo");
        environment.setProperty("app.review.demo-submissions.enabled","true");
        properties.setDevWorkflowUsers(Set.of(2L)); // Even accidental manager-demo configuration cannot escalate this participant.
        ReviewAuthenticatedPrincipal student = (ReviewAuthenticatedPrincipal) converter.convert(jwt(2L,"AccessToken",null)).getPrincipal();
        assertThat(student.getAuthUserId()).isEqualTo(2L);
        assertThat(student.getUserId()).isEqualTo(account.getDevParticipantId());
        assertThat(student.getPermissions()).containsExactlyInAnyOrder(ReviewPermission.READ,ReviewPermission.SUBMIT);
    }
    @Test void studentBindingRejectsNonDemoDuplicateMappingAndForeignAssessment() {
        ReviewAuthProperties.Account account = studentBinding();
        assertThatThrownBy(() -> converter.convert(jwt(2L,"AccessToken",null))).isInstanceOf(OAuth2AuthenticationException.class);
        environment.setActiveProfiles("dev");
        environment.setProperty("app.review.demo-submissions.enabled","true");
        assertThatThrownBy(() -> converter.convert(jwt(2L,"AccessToken",null))).isInstanceOf(OAuth2AuthenticationException.class);
        environment.setActiveProfiles("dev","local-demo");
        account.setAssessmentIds(Set.of(UUID.randomUUID()));
        assertThatThrownBy(() -> converter.convert(jwt(2L,"AccessToken",null))).isInstanceOf(OAuth2AuthenticationException.class);
        account.setAssessmentIds(Set.of(UUID.fromString("e0121220-0000-4000-8000-000000000100")));
        ReviewAuthProperties.Account duplicate = new ReviewAuthProperties.Account();
        duplicate.setDevParticipantId(account.getDevParticipantId()); properties.getAccounts().put(4L,duplicate);
        assertThatThrownBy(() -> converter.convert(jwt(2L,"AccessToken",null))).isInstanceOf(OAuth2AuthenticationException.class);
    }
}
