package org.example.gradingservice.config;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.web.SecurityFilterChain;

import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
    @Bean
    @ConditionalOnMissingBean(SecurityFilterChain.class)
    public SecurityFilterChain reviewSecurityFilterChain(HttpSecurity http, org.springframework.core.env.Environment environment,
            org.springframework.beans.factory.ObjectProvider<org.example.gradingservice.security.ReviewJwtConverter> converters,
            org.springframework.beans.factory.ObjectProvider<org.springframework.security.oauth2.jwt.JwtDecoder> decoders) {
        boolean realAuth = environment.getProperty("app.review.auth.enabled",Boolean.class,false);
        if (environment.acceptsProfiles(org.springframework.core.env.Profiles.of("dev")) && !realAuth) {
            http.csrf(AbstractHttpConfigurer::disable).authorizeHttpRequests(auth -> auth.anyRequest().permitAll());
            return http.build();
        }
        http.csrf(AbstractHttpConfigurer::disable)
                .authorizeHttpRequests(auth -> {
                    if (environment.acceptsProfiles(org.springframework.core.env.Profiles.of("local-demo"))
                            && environment.getProperty("app.review.demo-submissions.enabled",Boolean.class,false)
                            && !environment.getProperty("app.review.auth.enabled",Boolean.class,false)) {
                        auth.requestMatchers(org.springframework.http.HttpMethod.POST,"/api/v1/dev/exm012/submissions/*/ai-proposals")
                                .access((authentication,context) -> {
                                    String remote = context.getRequest().getRemoteAddr();
                                    String origin = context.getRequest().getHeader("Origin");
                                    boolean loopback = "127.0.0.1".equals(remote) || "::1".equals(remote) || "0:0:0:0:0:0:0:1".equals(remote);
                                    boolean localPage = origin == null || "http://localhost:5173".equals(origin) || "http://127.0.0.1:5173".equals(origin);
                                    return new org.springframework.security.authorization.AuthorizationDecision(loopback && localPage);
                                });
                    }
                    auth.requestMatchers("/swagger-ui/**", "/v3/api-docs/**", "/error").permitAll().anyRequest().authenticated();
                })
                .exceptionHandling(errors -> errors.authenticationEntryPoint((request, response, failure) -> response.sendError(401)));
        org.example.gradingservice.security.ReviewJwtConverter converter = converters.getIfAvailable();
        if (converter != null) http.oauth2ResourceServer(oauth -> oauth.authenticationEntryPoint(new org.example.gradingservice.security.ReviewAuthEntryPoint()).jwt(jwt -> jwt.decoder(decoders.getObject()).jwtAuthenticationConverter(converter)));
        return http.build();
    }

}
