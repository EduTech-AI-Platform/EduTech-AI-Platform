package fa.training.userservice.system.auth.guest;

import fa.training.userservice.exception.BadRequestException;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.experimental.NonFinal;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class GuestTokenService {

    JwtEncoder jwtEncoder;

    @NonFinal
    @Value("${jwt.guest-token.max-duration:2592000}")
    long maxDurationSeconds;

    public GuestTokenResponse issue(GuestTokenRequest request) {
        Instant now = Instant.now();
        if (!request.expiresAt().isAfter(now)) {
            throw new BadRequestException("expiresAt must be in the future");
        }
        if (request.expiresAt().isAfter(now.plus(Duration.ofSeconds(maxDurationSeconds)))) {
            throw new BadRequestException("expiresAt is too far in the future");
        }

        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer("rbac-api")
                .issuedAt(now)
                .expiresAt(request.expiresAt())
                .subject("guest:" + request.participantId())
                .claim("type", "GuestToken")
                .claim("pid", request.participantId().toString())
                .claim("aid", request.assessmentId().toString())
                .claim("gen", request.generation())
                .build();

        String token = jwtEncoder.encode(JwtEncoderParameters.from(claims)).getTokenValue();
        return new GuestTokenResponse(token, request.expiresAt());
    }
}
