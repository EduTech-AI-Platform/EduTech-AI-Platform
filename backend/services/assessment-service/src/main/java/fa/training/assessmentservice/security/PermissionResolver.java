package fa.training.assessmentservice.security;

import java.util.Set;

public interface PermissionResolver {

    Set<String> resolve(Long userId, String bearerToken);
}
