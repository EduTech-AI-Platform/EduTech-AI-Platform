package org.example.gradingservice.security;

import lombok.RequiredArgsConstructor;
import org.example.gradingservice.config.ReviewAuthProperties;
import org.example.gradingservice.dto.ReviewAuthenticatedPrincipal;
import org.example.gradingservice.enums.ReviewPermission;
import org.example.gradingservice.helper.ReviewAuthIdentity;
import org.example.gradingservice.service.impl.ReviewAuthAccessClient;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import java.util.*;

@Component @RequiredArgsConstructor
@ConditionalOnProperty(name="app.review.auth.enabled",havingValue="true")
public class ReviewJwtConverter implements Converter<Jwt, AbstractAuthenticationToken> {
    private final ReviewAuthProperties properties;
    private final ReviewAuthAccessClient access;
    private final org.springframework.core.env.Environment environment;
    @Override public AbstractAuthenticationToken convert(Jwt jwt) {
        Long userId;
        try {
            Object value = jwt.getClaim("uid");
            userId = Long.valueOf(String.valueOf(value));
            if (userId < 1 || !"AccessToken".equals(jwt.getClaimAsString("type"))) throw new IllegalArgumentException();
        } catch (RuntimeException error) { throw new OAuth2AuthenticationException("invalid_token"); }
        ReviewAuthProperties.Account account = properties.getAccounts().get(userId);
        if (account == null || account.getTenantId() == null || !properties.getActiveTenants().contains(account.getTenantId()))
            throw new OAuth2AuthenticationException(new org.springframework.security.oauth2.core.OAuth2Error("access_denied"), "Account has no active review tenant membership");
        Object signedTenant = jwt.getClaim("tenantId");
        if (signedTenant != null && !String.valueOf(account.getTenantId()).equals(String.valueOf(signedTenant)))
            throw new OAuth2AuthenticationException(new org.springframework.security.oauth2.core.OAuth2Error("access_denied"), "Token and configured review tenant differ");
        Set<String> codes = access.globalPermissions(jwt.getTokenValue());
        Set<ReviewPermission> granted = EnumSet.noneOf(ReviewPermission.class);
        properties.getPermissionCodes().forEach((permission, required) -> {
            if (required != null && required.stream().anyMatch(codes::contains)) granted.add(permission);
        });
        // Temporary local workflow access; verified identity and assessment scope still apply.
        if (environment.acceptsProfiles(org.springframework.core.env.Profiles.of("dev"))
                && properties.getDevWorkflowUsers().contains(userId)) {
            granted.addAll(EnumSet.allOf(ReviewPermission.class));
        }
        UUID reviewerId = ReviewAuthIdentity.reviewerId(account.getTenantId(),userId);
        if (account.getDevParticipantId() != null) {
            reviewerId = org.example.gradingservice.helper.DemoParticipantBindingValidator.resolve(account, properties, environment);
            granted.retainAll(EnumSet.of(ReviewPermission.READ, ReviewPermission.SUBMIT));
            if (codes.contains("ASSESSMENT_TAKE")) granted.addAll(EnumSet.of(ReviewPermission.READ, ReviewPermission.SUBMIT));
        }
        ReviewAuthenticatedPrincipal principal = new ReviewAuthenticatedPrincipal(reviewerId,
                account.getTenantId(),granted,account.getAssessmentIds(),userId);
        return UsernamePasswordAuthenticationToken.authenticated(principal,null,
                granted.stream().map(permission -> new SimpleGrantedAuthority("REVIEW_"+permission.name())).toList());
    }
}
