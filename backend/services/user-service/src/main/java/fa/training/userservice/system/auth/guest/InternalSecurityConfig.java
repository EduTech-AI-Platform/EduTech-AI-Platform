package fa.training.userservice.system.auth.guest;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.AuthorizationFilter;

@Configuration
public class InternalSecurityConfig {

    @Bean
    @Order(1)
    public SecurityFilterChain internalSecurityFilterChain(
            HttpSecurity http,
            @Value("${app.internal.guest-token-secret:}") String guestSecret,
            @Value("${app.internal.token:local-dev-token}") String internalToken
    ) throws Exception {
        String effectiveSecret = (guestSecret != null && !guestSecret.isBlank()) ? guestSecret : internalToken;
        http
                .securityMatcher("/internal/**", "/api/internal/**")
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth.anyRequest().permitAll())
                .addFilterBefore(new InternalTokenFilter(effectiveSecret), AuthorizationFilter.class);

        return http.build();
    }
}
