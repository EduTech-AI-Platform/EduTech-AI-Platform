package fa.training.assessmentservice.grpc;

import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;

public class InternalTokenAuthenticationProvider implements AuthenticationProvider {
    public static final String SERVICE_AUTHORITY = "ROLE_SERVICE";

    private final byte[] expected;

    public InternalTokenAuthenticationProvider(String token) {
        this.expected = token == null || token.isBlank() ? null : token.getBytes(StandardCharsets.UTF_8);
    }

    @Override
    public Authentication authenticate(Authentication authentication) {
        Object credentials = authentication.getCredentials();
        byte[] supplied = credentials == null ? new byte[0] : credentials.toString().getBytes(StandardCharsets.UTF_8);
        if (expected == null || !MessageDigest.isEqual(expected, supplied)) {
            throw new BadCredentialsException("Invalid internal token");
        }
        return UsernamePasswordAuthenticationToken.authenticated(
                "internal-service", null, List.of(new SimpleGrantedAuthority(SERVICE_AUTHORITY)));
    }

    @Override
    public boolean supports(Class<?> authentication) {
        return UsernamePasswordAuthenticationToken.class.isAssignableFrom(authentication);
    }
}
