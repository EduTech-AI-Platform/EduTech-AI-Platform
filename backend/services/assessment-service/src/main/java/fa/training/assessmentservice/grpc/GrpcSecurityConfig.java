package fa.training.assessmentservice.grpc;

import fa.training.assessmentservice.config.InternalApiProperties;
import io.grpc.Metadata;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.grpc.server.GlobalServerInterceptor;
import org.springframework.grpc.server.security.AuthenticationProcessInterceptor;
import org.springframework.grpc.server.security.GrpcSecurity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;

@Configuration
public class GrpcSecurityConfig {
    static final Metadata.Key<String> TOKEN = Metadata.Key.of("x-internal-token", Metadata.ASCII_STRING_MARSHALLER);

    @Bean
    @GlobalServerInterceptor
    AuthenticationProcessInterceptor internalTokenSecurity(GrpcSecurity grpc, InternalApiProperties internal)
            throws Exception {
        return grpc
                .authenticationExtractor((headers, attributes, method) -> {
                    String token = headers.get(TOKEN);
                    return token == null ? null : UsernamePasswordAuthenticationToken.unauthenticated("internal-service", token);
                })
                .authenticationProvider(new InternalTokenAuthenticationProvider(internal.token()))
                .authorizeRequests(requests -> requests
                        .methods("grpc.health.v1.Health/*").permitAll()
                        .allRequests().hasAuthority(InternalTokenAuthenticationProvider.SERVICE_AUTHORITY))
                .build();
    }
}
