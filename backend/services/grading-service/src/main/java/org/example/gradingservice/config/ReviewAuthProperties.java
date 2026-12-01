package org.example.gradingservice.config;

import lombok.Getter;
import lombok.Setter;
import org.example.gradingservice.enums.ReviewPermission;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;
import java.util.*;

@Getter @Setter @Component
@ConfigurationProperties(prefix="app.review.auth")
public class ReviewAuthProperties {
    private boolean enabled;
    private String baseUrl = "http://localhost:8080";
    private String jwkSetUri = "http://localhost:8080/api/auth/jwks";
    private String issuer = "rbac-api";
    private Set<Long> devWorkflowUsers = new HashSet<>();
    private Set<Long> activeTenants = new HashSet<>();
    private Map<Long, Account> accounts = new HashMap<>();
    private Map<ReviewPermission, Set<String>> permissionCodes = new EnumMap<>(ReviewPermission.class);
    public ReviewAuthProperties() {
        for (ReviewPermission permission : ReviewPermission.values()) permissionCodes.put(permission,Set.of("REVIEW_"+permission.name()));
    }
    @Getter @Setter
    public static class Account {
        private Long tenantId;
        private UUID devParticipantId;
        private Set<UUID> assessmentIds = new HashSet<>();
    }
}
