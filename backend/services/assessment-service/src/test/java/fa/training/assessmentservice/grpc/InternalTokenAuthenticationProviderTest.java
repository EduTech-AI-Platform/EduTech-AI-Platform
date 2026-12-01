package fa.training.assessmentservice.grpc;

import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class InternalTokenAuthenticationProviderTest {
    @Test
    void matchingTokenAuthenticatesTheCallerAsAService() {
        Authentication result = authenticate("s3cret", "s3cret");

        assertTrue(result.isAuthenticated());
        assertEquals("internal-service", result.getName());
        assertTrue(result.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals(InternalTokenAuthenticationProvider.SERVICE_AUTHORITY)));
    }

    @Test
    void wrongTokenIsRefused() {
        assertThrows(BadCredentialsException.class, () -> authenticate("s3cret", "other"));
        assertThrows(BadCredentialsException.class, () -> authenticate("s3cret", ""));
    }

    @Test
    void anUnconfiguredTokenNeverAuthenticatesAnyone() {
        assertThrows(BadCredentialsException.class, () -> authenticate(null, ""));
        assertThrows(BadCredentialsException.class, () -> authenticate("", ""));
        assertThrows(BadCredentialsException.class, () -> authenticate("  ", "  "));
        assertThrows(BadCredentialsException.class, () -> authenticate(null, "anything"));
    }

    private static Authentication authenticate(String configured, String supplied) {
        return new InternalTokenAuthenticationProvider(configured)
                .authenticate(UsernamePasswordAuthenticationToken.unauthenticated("internal-service", supplied));
    }
}
