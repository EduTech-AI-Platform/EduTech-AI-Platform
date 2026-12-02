package fa.training.userservice.system.auth.authentication.dto.response;

import fa.training.userservice.usermanagement.rbac.user.Gender;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.LocalDate;
import java.util.Map;
import java.util.Set;
import java.time.Instant;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class AuthenticationResponse {

    String accessToken;

    @JsonInclude(JsonInclude.Include.NON_NULL)
    Boolean rememberMe;

    @JsonInclude(JsonInclude.Include.NON_NULL)
    Instant sessionExpiresAt;

    @JsonInclude(JsonInclude.Include.NON_NULL)
    String nextAction;

    @JsonInclude(JsonInclude.Include.NON_NULL)
    String passwordChangeToken;

    @JsonInclude(JsonInclude.Include.NON_NULL)
    String refreshToken;

    @JsonInclude(JsonInclude.Include.NON_NULL)
    Boolean twoFactorRequired;

    @JsonInclude(JsonInclude.Include.NON_NULL)
    String twoFactorToken;

    Long id;
    String userCode;
    String email;
    String firstName;
    String lastName;
    String phone;
    LocalDate dateOfBirth;
    Gender gender;
    String address;
    String avatarUrl;
    String role;
    Set<String> roles;
    Set<String> permissions;
    Map<String, Set<String>> rolePermissions;
}
