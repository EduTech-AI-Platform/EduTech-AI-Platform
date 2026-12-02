package fa.training.userservice.security;

import fa.training.userservice.system.auth.token.refresh.RefreshTokenService;
import jakarta.annotation.Nonnull;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import fa.training.userservice.system.auth.session.LoginSessionService;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.AuthenticationException;

@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String AUTH_PATH_PREFIX = "/api/auth/";
    private static final Logger LOGGER = LoggerFactory.getLogger(JwtAuthenticationFilter.class);

    RefreshTokenService refreshTokenService;
    UserDetailsServiceImpl userDetailsService;
    LoginSessionService sessions;

    @Override
    protected void doFilterInternal(@Nonnull HttpServletRequest request,
                                    @Nonnull HttpServletResponse response,
                                    @Nonnull FilterChain filterChain)
            throws ServletException, IOException {

        try {
            // API authentication must not inherit an OAuth HTTP session after JWT revocation.
            if (request.getServletPath().startsWith("/api/")) SecurityContextHolder.clearContext();
            String token = getTokenFromRequest(request);

            if (token != null) {

                Jwt jwt = refreshTokenService.decodeAccessToken(token);

                String sid = jwt.getClaimAsString("sid");
                if (sid == null || !sid.matches("[0-9]{1,18}"))
                    throw new BadCredentialsException("Please sign in again");
                sessions.assertActive(Long.valueOf(sid), jwt.getSubject());
                UserDetails userDetails = userDetailsService.loadUserByUsername(jwt.getSubject());
                if (!userDetails.isEnabled() || !userDetails.isAccountNonLocked())
                    throw new BadCredentialsException("Account is not available");

                UsernamePasswordAuthenticationToken authentication =
                        new UsernamePasswordAuthenticationToken(
                                userDetails,
                                null,
                                userDetails.getAuthorities()
                        );

                authentication.setDetails(
                        new WebAuthenticationDetailsSource().buildDetails(request)
                );

                SecurityContextHolder.getContext().setAuthentication(authentication);
            }

        } catch (JwtException | AuthenticationException ex) {
            LOGGER.warn("JWT authentication failed on path {}: {}", request.getServletPath(), ex.getMessage());
            SecurityContextHolder.clearContext();
        }

        filterChain.doFilter(request, response);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getServletPath();

        return path != null && path.startsWith(AUTH_PATH_PREFIX) && !path.equals("/api/auth/me");
    }

    private String getTokenFromRequest(HttpServletRequest request) {
        String bearer = request.getHeader("Authorization");

        if (StringUtils.hasText(bearer) && bearer.startsWith("Bearer ")) {
            return bearer.substring(7);
        }

        return null;
    }

}
