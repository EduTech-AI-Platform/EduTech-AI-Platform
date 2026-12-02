package fa.training.courseservice.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

@Configuration
public class InternalSecurityConfig {

    @Bean
    @Order(1)
    public SecurityFilterChain internalSecurityFilterChain(
            HttpSecurity http,
            @Value("${app.internal.token:local-dev-token}") String internalToken
    ) throws Exception {
        byte[] expected = internalToken == null || internalToken.isBlank()
                ? null : internalToken.getBytes(StandardCharsets.UTF_8);

        OncePerRequestFilter tokenFilter = new OncePerRequestFilter() {
            @Override
            protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
                    throws ServletException, IOException {
                String supplied = request.getHeader("X-Internal-Token");
                boolean allowed = expected != null
                        && supplied != null
                        && MessageDigest.isEqual(expected, supplied.getBytes(StandardCharsets.UTF_8));
                if (!allowed) {
                    response.setStatus(HttpStatus.UNAUTHORIZED.value());
                    return;
                }
                chain.doFilter(request, response);
            }
        };

        http.securityMatcher("/api/internal/**")
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth.anyRequest().permitAll())
                .addFilterBefore(tokenFilter, AuthorizationFilter.class);
        return http.build();
    }
}
