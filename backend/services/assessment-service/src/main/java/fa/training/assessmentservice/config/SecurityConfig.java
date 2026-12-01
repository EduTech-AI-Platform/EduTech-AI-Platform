package fa.training.assessmentservice.config;

import fa.training.assessmentservice.security.ActorJwtConverter;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.security.PermissionProperties;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.authorization.AuthorizationManager;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.RequestAuthorizationContext;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SecurityConfig {

    private static final String[] PUBLIC_PATHS = {
            "/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html", "/error"
    };

    private static final String[] GUEST_PUBLIC_PATHS = {
            "/api/v1/guest/enter", "/api/v1/guest/links/preview", "/api/v1/guest/links/join"
    };

    private static final String[] ATTEMPT_PATHS = {
            "/api/v1/attempts/**", "/api/v1/assessment/*/attempts", "/api/v1/assessment/*/attempts/**"
    };

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain apiSecurityFilterChain(HttpSecurity http, ActorJwtConverter actorJwtConverter,
                                                      PermissionProperties permissions) throws Exception {
        http.csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(PUBLIC_PATHS).permitAll()
                        .requestMatchers(HttpMethod.POST, GUEST_PUBLIC_PATHS).permitAll()
                        .requestMatchers(ATTEMPT_PATHS).authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/v1/*/export").access(needs(permissions.exportData()))
                        .requestMatchers(HttpMethod.POST, "/api/v1/*/import").access(needs(permissions.importData()))
                        .requestMatchers(HttpMethod.GET, "/api/v1/**").access(needs(permissions.read()))
                        .requestMatchers(HttpMethod.POST, "/api/v1/*", "/api/v1/*/batch").access(needs(permissions.create()))
                        .requestMatchers(HttpMethod.POST, "/api/v1/**").access(needs(permissions.update()))
                        .requestMatchers(HttpMethod.PUT, "/api/v1/**").access(needs(permissions.update()))
                        .requestMatchers(HttpMethod.PATCH, "/api/v1/**").access(needs(permissions.update()))
                        .requestMatchers(HttpMethod.DELETE, "/api/v1/**").access(needs(permissions.delete()))
                        .requestMatchers("/api/v1/**").denyAll()
                        .anyRequest().authenticated())
                .oauth2ResourceServer(oauth2 -> oauth2
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(actorJwtConverter)));
        return http.build();
    }

    private AuthorizationManager<RequestAuthorizationContext> needs(String permission) {
        return (authentication, context) -> {
            Authentication current = authentication.get();
            boolean granted = current != null
                    && current.getPrincipal() instanceof CurrentActor actor
                    && actor.hasPermission(permission);
            return new AuthorizationDecision(granted);
        };
    }
}
