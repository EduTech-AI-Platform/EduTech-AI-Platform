package org.example.gradingservice.dto;

import java.security.Principal;
import java.util.Set;
import java.util.UUID;
import lombok.Getter;
import org.example.gradingservice.enums.ReviewPermission;

/** Construct only in the trusted Auth adapter AFTER token/session verification, never from request headers/body. */
@Getter
public class ReviewAuthenticatedPrincipal implements Principal {
    private final UUID userId;
    private final Long authUserId;
    private final Long tenantId;
    private final Set<ReviewPermission> permissions;
    private final Set<UUID> assignableAssessmentIds;
    public ReviewAuthenticatedPrincipal(UUID userId, Long tenantId, Set<ReviewPermission> permissions,
            Set<UUID> assignableAssessmentIds) {
        this(userId,tenantId,permissions,assignableAssessmentIds,null);
    }
    public ReviewAuthenticatedPrincipal(UUID userId, Long tenantId, Set<ReviewPermission> permissions,
            Set<UUID> assignableAssessmentIds, Long authUserId) {
        this.authUserId = authUserId;
        this.userId = userId; this.tenantId = tenantId;
        this.permissions = Set.copyOf(permissions); this.assignableAssessmentIds = Set.copyOf(assignableAssessmentIds);
    }
    @Override public String getName() { return userId.toString(); }
}
