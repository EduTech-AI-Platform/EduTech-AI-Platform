package org.example.gradingservice.helper;

import java.util.UUID;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.dto.ReviewActor;
import org.example.gradingservice.dto.ReviewAuthenticatedPrincipal;
import org.example.gradingservice.enums.ReviewPermission;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.example.gradingservice.service.ReviewTenantStatusProvider;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class ReviewPermissionGuard {
    private final Environment environment;
    private final ObjectProvider<DevReviewFixtures> fixtures;
    private final ObjectProvider<ReviewTenantStatusProvider> tenants;

    public ReviewActor authenticatedActor() {
        ReviewAuthenticatedPrincipal principal = principal();
        requireTenant(principal.getTenantId());
        return new ReviewActor(principal.getTenantId(), principal.getUserId());
    }

    public void require(ReviewActor actor, ReviewPermission permission, UUID assessmentId) {
        if (environment.acceptsProfiles(Profiles.of("dev")) && !environment.getProperty("app.review.auth.enabled",Boolean.class,false) && fixtures.getIfAvailable() != null) {
            // Existing, explicitly enabled demo path only. Production never accepts X-Dev-User.
            fixtures.getObject().validateReviewer(actor.getTenantId(), actor.getReviewerId());
            if (permission == ReviewPermission.MODERATE && !DevReviewFixtures.CHARLIE.equals(actor.getReviewerId()))
                throw new AccessDeniedException("Instructor review permission is required");
            return;
        }
        ReviewAuthenticatedPrincipal principal = principal();
        if (!principal.getUserId().equals(actor.getReviewerId()) || !principal.getTenantId().equals(actor.getTenantId()))
            throw new AccessDeniedException("Authenticated actor and review data scope differ");
        requireTenant(principal.getTenantId());
        if (!principal.getPermissions().contains(permission)) throw new AccessDeniedException("Missing review permission");
        if ((permission == ReviewPermission.ASSIGN || permission == ReviewPermission.MODERATE) && assessmentId != null
                && !principal.getAssignableAssessmentIds().contains(assessmentId))
            throw new AccessDeniedException("Assessment is outside management scope");
    }

    public Set<UUID> manageableAssessmentIds(ReviewActor actor) {
        require(actor, ReviewPermission.ASSIGN, null);
        if (environment.acceptsProfiles(Profiles.of("dev")) && !environment.getProperty("app.review.auth.enabled",Boolean.class,false) && fixtures.getIfAvailable() != null)
            return Set.of(DevReviewFixtures.ASSESSMENT);
        return Set.copyOf(principal().getAssignableAssessmentIds());
    }

    public Set<UUID> instructorAssessmentIds(ReviewActor actor) {
        require(actor, ReviewPermission.MODERATE, null);
        if (environment.acceptsProfiles(Profiles.of("dev")) && !environment.getProperty("app.review.auth.enabled",Boolean.class,false) && fixtures.getIfAvailable() != null)
            return Set.of(DevReviewFixtures.ASSESSMENT);
        return Set.copyOf(principal().getAssignableAssessmentIds());
    }

    private ReviewAuthenticatedPrincipal principal() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated() || authentication instanceof AnonymousAuthenticationToken)
            throw new AuthenticationCredentialsNotFoundException("Review authentication is required");
        if (!(authentication.getPrincipal() instanceof ReviewAuthenticatedPrincipal principal))
            throw new ReviewIntegrationUnavailableException("Verified Auth principal mapping is not configured for reviews");
        if (principal.getUserId() == null || principal.getTenantId() == null || principal.getTenantId() < 1)
            throw new AccessDeniedException("Invalid authenticated review identity");
        return principal;
    }

    private void requireTenant(Long tenantId) {
        ReviewTenantStatusProvider provider = tenants.getIfAvailable();
        if (provider == null) throw new ReviewIntegrationUnavailableException("Active tenant integration is not configured for reviews");
        if (!provider.isActive(tenantId)) throw new AccessDeniedException("Tenant is inactive");
    }
}
