package org.example.gradingservice;

import java.util.Set;
import java.util.UUID;
import org.example.gradingservice.dto.ReviewActor;
import org.example.gradingservice.dto.ReviewAuthenticatedPrincipal;
import org.example.gradingservice.enums.ReviewPermission;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.example.gradingservice.helper.ReviewPermissionGuard;
import org.example.gradingservice.helper.DevReviewFixtures;
import org.example.gradingservice.service.ReviewTenantStatusProvider;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.support.DefaultListableBeanFactory;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import static org.assertj.core.api.Assertions.*;

class ReviewPermissionGuardTest {
    private final UUID user = UUID.randomUUID();
    private final UUID assessment = UUID.randomUUID();
    @AfterEach void clear() { SecurityContextHolder.clearContext(); }
    private ReviewPermissionGuard guard(Boolean active) {
        DefaultListableBeanFactory beans = new DefaultListableBeanFactory();
        if (active != null) beans.registerSingleton("tenants", (ReviewTenantStatusProvider) tenant -> active);
        StandardEnvironment environment = new StandardEnvironment();
        environment.setActiveProfiles("prod");
        return new ReviewPermissionGuard(environment,
                beans.getBeanProvider(DevReviewFixtures.class),
                beans.getBeanProvider(ReviewTenantStatusProvider.class));
    }
    private void login(Set<ReviewPermission> permissions, Set<UUID> scope) {
        ReviewAuthenticatedPrincipal principal = new ReviewAuthenticatedPrincipal(user, 1L, permissions, scope);
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(principal, "", Set.of()));
    }
    @Test void noAuthenticationIsRejectedBeforeAccessingAnyData() {
        assertThatThrownBy(() -> guard(true).authenticatedActor()).isInstanceOf(AuthenticationCredentialsNotFoundException.class);
    }
    @Test void unverifiedPrincipalShapeDoesNotGrantReviewAccess() {
        SecurityContextHolder.getContext().setAuthentication(UsernamePasswordAuthenticationToken.authenticated("user", "", Set.of()));
        assertThatThrownBy(() -> guard(true).authenticatedActor()).isInstanceOf(ReviewIntegrationUnavailableException.class);
    }
    @Test void currentTenantMustBeActiveAndIntegrationMustExist() {
        login(Set.of(ReviewPermission.READ), Set.of());
        assertThatThrownBy(() -> guard(false).authenticatedActor()).isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> guard(null).authenticatedActor()).isInstanceOf(ReviewIntegrationUnavailableException.class);
    }
    @Test void actionPermissionAndActorTenantAreBothRequired() {
        login(Set.of(ReviewPermission.READ), Set.of());
        ReviewPermissionGuard guard = guard(true);
        guard.require(new ReviewActor(1L, user), ReviewPermission.READ, null);
        assertThatThrownBy(() -> guard.require(new ReviewActor(1L, user), ReviewPermission.SUBMIT, null)).isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> guard.require(new ReviewActor(2L, user), ReviewPermission.READ, null)).isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> guard.require(new ReviewActor(1L, UUID.randomUUID()), ReviewPermission.READ, null)).isInstanceOf(AccessDeniedException.class);
    }
    @Test void assignmentRequiresExplicitAssessmentManagementScope() {
        login(Set.of(ReviewPermission.ASSIGN), Set.of(assessment));
        guard(true).require(new ReviewActor(1L, user), ReviewPermission.ASSIGN, assessment);
        assertThatThrownBy(() -> guard(true).require(new ReviewActor(1L, user), ReviewPermission.ASSIGN, UUID.randomUUID()))
                .isInstanceOf(AccessDeniedException.class);
    }
}
