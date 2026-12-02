package fa.training.userservice.system.auth.authentication;

import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.system.auth.accountsetup.TemporaryPasswordSetupService;
import fa.training.userservice.security.UserDetailsServiceImpl;
import fa.training.userservice.security.UserPrincipal;
import fa.training.userservice.system.auth.authentication.dto.request.LoginRequest;
import fa.training.userservice.system.auth.authentication.dto.request.ResetPasswordRequest;
import fa.training.userservice.system.auth.authentication.dto.request.TokenRequest;
import fa.training.userservice.system.auth.authentication.dto.response.AuthenticationResponse;
import fa.training.userservice.system.auth.twofactor.TwoFactorService;
import fa.training.userservice.system.auth.twofactor.TwoFactorTokenService;
import fa.training.userservice.system.auth.twofactor.dto.TwoFactorLoginRequest;
import fa.training.userservice.system.auth.token.onetime.OneTimeToken;
import fa.training.userservice.system.auth.token.onetime.OneTimeTokenService;
import fa.training.userservice.system.auth.token.refresh.RefreshToken;
import fa.training.userservice.system.auth.token.refresh.RefreshTokenService;
import fa.training.userservice.usermanagement.rbac.role.Role;
import fa.training.userservice.usermanagement.rbac.role.RoleRepository;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import org.springframework.transaction.annotation.Transactional;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import fa.training.userservice.exception.AccountLockedException;
import fa.training.userservice.system.auth.bruteforce.LoginAttemptResult;
import fa.training.userservice.system.auth.bruteforce.LoginAttemptService;
import org.springframework.security.authentication.BadCredentialsException;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import fa.training.userservice.usermanagement.account.UserAccountStateRules;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.LockedException;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AuthServiceImpl implements AuthService {

    AuthenticationManager authenticationManager;
    UserDetailsServiceImpl userDetailsService;
    RefreshTokenService refreshTokenService;
    OneTimeTokenService oneTimeTokenService;
    UserRepository userRepository;
    RoleRepository roleRepository;
    PasswordEncoder passwordEncoder;
    TwoFactorService twoFactorService;
    TwoFactorTokenService twoFactorTokenService;
    LoginAttemptService loginAttemptService;
    TemporaryPasswordSetupService temporarySetup;

    @Override
    public AuthenticationResponse login(LoginRequest request) {
        User candidate = userRepository.findByEmailIgnoreCase(request.email()).orElse(null);
        String attemptEmail = candidate != null && candidate.isPasswordChangeRequired()
                ? candidate.getEmail() : request.email();
        if (loginAttemptService.isBlocked(attemptEmail)) {
            LoginAttemptResult status = loginAttemptService.getLockoutStatus(attemptEmail);
            long remainingMinutes = calculateRemainingMinutes(status.lockoutUntil());
            throw new AccountLockedException(
                    "Tài khoản đã bị tạm khóa do nhập sai mật khẩu quá 5 lần. Vui lòng thử lại sau "
                            + remainingMinutes + " phút hoặc liên hệ Quản trị viên.",
                    status.lockoutUntil(),
                    remainingMinutes
            );
        }

        Authentication authentication;
        try {
            if (candidate != null && candidate.isPasswordChangeRequired()) {
                String setupToken = temporarySetup.begin(candidate.getId(), request.password());
                loginAttemptService.loginSucceeded(attemptEmail);
                return AuthenticationResponse.builder()
                        .nextAction("CHANGE_TEMPORARY_PASSWORD")
                        .passwordChangeToken(setupToken).build();
            }
            authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(
                            request.email(),
                            request.password()
                    )
            );
        } catch (BadCredentialsException ex) {
            LoginAttemptResult result = loginAttemptService.loginFailed(attemptEmail);
            if (result.blocked()) {
                long remainingMinutes = calculateRemainingMinutes(result.lockoutUntil());
                throw new AccountLockedException(
                        "Tài khoản của bạn đã bị tạm khóa 15 phút do nhập sai mật khẩu quá 5 lần.",
                        result.lockoutUntil(),
                        remainingMinutes
                );
            }
            throw new BadCredentialsException(
                    "Sai email hoặc mật khẩu. Bạn còn " + result.attemptsLeft() + " lần thử trước khi tài khoản bị khóa tạm thời."
            );
        }

        loginAttemptService.loginSucceeded(attemptEmail);

        UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();
        User user = principal.getUser();

        if (Boolean.TRUE.equals(user.getTwoFactorEnabled())) {
            String twoFactorToken = twoFactorTokenService.createTwoFactorToken(user.getId(), request.rememberMe());
            return AuthenticationResponse.builder()
                    .twoFactorRequired(true)
                    .twoFactorToken(twoFactorToken)
                    .build();
        }

        assertAccountAvailable(user);
        String refreshToken = refreshTokenService.createRefreshToken(user, request.rememberMe());
        String accessToken = refreshTokenService.generateAccessToken(authentication, refreshToken);

        return buildAuthResponse(principal, accessToken, refreshToken);
    }

    @Override
    @Transactional
    public AuthenticationResponse verifyTwoFactorLogin(TwoFactorLoginRequest request) {
        Long userId = twoFactorTokenService.validateToken(request.twoFactorToken());

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BadRequestException("User not found"));

        if (!Boolean.TRUE.equals(user.getTwoFactorEnabled())) {
            throw new BadRequestException("Two-factor authentication is not enabled for this user");
        }

        boolean valid = twoFactorService.verify(userId, request.code());
        if (!valid) {
            valid = twoFactorService.verifyBackupCode(userId, request.code());
        }
        if (!valid) {
            twoFactorTokenService.recordFailedAttempt(request.twoFactorToken());
            throw new BadRequestException("Invalid verification code");
        }

        boolean rememberMe = twoFactorTokenService.isRememberMe(request.twoFactorToken());
        twoFactorTokenService.consumeToken(request.twoFactorToken());

        UserPrincipal principal = UserPrincipal.fromUser(user);
        Authentication authentication = new UsernamePasswordAuthenticationToken(
                principal,
                null,
                principal.getAuthorities()
        );

        assertAccountAvailable(user);
        String refreshToken = refreshTokenService.createRefreshToken(user, rememberMe);
        String accessToken = refreshTokenService.generateAccessToken(authentication, refreshToken);

        return buildAuthResponse(principal, accessToken, refreshToken);
    }

    private void assertAccountAvailable(User user) {
        if (!UserAccountStateRules.isLoginEligible(user))
            throw new DisabledException("Account is not active");
        if (UserAccountStateRules.isLocked(user))
            throw new LockedException("Account is locked");
    }

    private long calculateRemainingMinutes(LocalDateTime lockoutUntil) {
        if (lockoutUntil == null) {
            return 15;
        }
        long minutes = Duration.between(LocalDateTime.now(), lockoutUntil).toMinutes();
        return Math.max(1, minutes);
    }

    @Override
    @Transactional
    public AuthenticationResponse loginWithGoogle(String email, String firstName, String lastName) {
        if (!StringUtils.hasText(email)) {
            throw new BadRequestException("Google account email is required");
        }

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new BadRequestException(
                        "No FAMS account is assigned to this Google email. Contact an administrator."
                ));
        if (!Boolean.TRUE.equals(user.getIsActive())) {
            throw new BadRequestException("Complete account setup from your invitation email before signing in.");
        }
        user = updateUserFromGoogleProfile(user, firstName, lastName);

        UserPrincipal principal = UserPrincipal.fromUser(user);
        Authentication authentication = new UsernamePasswordAuthenticationToken(
                principal,
                null,
                principal.getAuthorities()
        );

        assertAccountAvailable(user);
        String refreshToken = refreshTokenService.createRefreshToken(user);
        String accessToken = refreshTokenService.generateAccessToken(authentication, refreshToken);

        return buildAuthResponse(principal, accessToken, refreshToken);
    }

    @Override
    @Transactional
    public AuthenticationResponse refresh(TokenRequest request) {

        RefreshToken refreshToken = refreshTokenService.verifyRefreshToken(request.token());

        User user = refreshToken.getUser();
        assertAccountAvailable(user);

        UserDetails userDetails = userDetailsService.loadUserByUsername(user.getEmail());

        Authentication authentication = new UsernamePasswordAuthenticationToken(
                userDetails, null, userDetails.getAuthorities()
        );

        String newRefreshToken = refreshTokenService.rotateRefreshToken(refreshToken);
        String newAccessToken = refreshTokenService.generateAccessToken(authentication, newRefreshToken);

        if (userDetails instanceof UserPrincipal principal) {
            return buildAuthResponse(principal, newAccessToken, newRefreshToken);
        }

        Set<String> roles = resolveRoles(user);
        Set<String> permissions = resolvePermissions(user);
        Map<String, Set<String>> rolePermissions = resolveRolePermissions(user, roles);

        return withSessionMetadata(AuthenticationResponse.builder()
            .accessToken(newAccessToken)
            .refreshToken(newRefreshToken)
            .id(user.getId())
            .userCode(user.getUserCode())
            .email(user.getEmail())
            .firstName(user.getFirstName())
            .lastName(user.getLastName())
            .phone(user.getPhone())
            .dateOfBirth(user.getDateOfBirth())
            .gender(user.getGender())
            .address(user.getAddress())
            .avatarUrl(user.getAvatarUrl())
            .role(roles.stream().findFirst().orElse(null))
            .roles(roles)
            .permissions(permissions)
            .rolePermissions(rolePermissions)
            .build(), newRefreshToken);
    }

    @Override
    public void logout(TokenRequest request) {
        refreshTokenService.revokeRefreshToken(request.token());
    }

    @Override
    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        OneTimeToken resetToken = oneTimeTokenService.verifyOneTimeToken(
                request.token(), OneTimeToken.TokenType.RESET_PASSWORD
        );

        User user = resetToken.getUser();
        if (!UserAccountStateRules.isLoginEligible(user))
            throw new DisabledException("Password reset is not available for this account state");

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);

        refreshTokenService.revokeAllRefreshTokens(user.getId());

        oneTimeTokenService.markUsed(resetToken);
    }

    @Override
    @Transactional(readOnly = true)
    public AuthenticationResponse getCurrentUser(Authentication authentication) {
        if (authentication == null || !(authentication.getPrincipal() instanceof UserPrincipal principal)) {
            throw new BadRequestException("User is not authenticated");
        }

        User user = userRepository.findById(principal.getUser().getId())
                .orElse(principal.getUser());

        UserPrincipal freshPrincipal = UserPrincipal.fromUser(user);
        return buildAuthResponse(freshPrincipal, null, null);
    }

    private User updateUserFromGoogleProfile(User user, String firstName, String lastName) {
        boolean shouldUpdate = false;

        if (!StringUtils.hasText(user.getFirstName())) {
            user.setFirstName(resolveFirstName(firstName, user.getEmail()));
            shouldUpdate = true;
        }

        if (!StringUtils.hasText(user.getLastName()) && StringUtils.hasText(lastName)) {
            user.setLastName(resolveLastName(lastName));
            shouldUpdate = true;
        }

        if (!shouldUpdate) {
            return user;
        }

        return userRepository.save(user);
    }

    private String resolveFirstName(String firstName, String email) {
        if (StringUtils.hasText(firstName)) {
            return firstName.trim();
        }

        if (StringUtils.hasText(email) && email.contains("@")) {
            return email.substring(0, email.indexOf('@'));
        }

        return "GoogleUser";
    }

    private String resolveLastName(String lastName) {
        if (StringUtils.hasText(lastName)) {
            return lastName.trim();
        }

        return null;
    }

    private AuthenticationResponse buildAuthResponse(
            UserPrincipal principal,
            String accessToken,
            String refreshToken
    ) {
        User user = principal.getUser();
        Set<String> roles = resolveRoles(user);
        Set<String> permissions = resolvePermissions(user);
        Map<String, Set<String>> rolePermissions = resolveRolePermissions(user, roles);

        AuthenticationResponse response = AuthenticationResponse.builder()
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .id(user.getId())
                .userCode(user.getUserCode())
                .email(user.getEmail())
                .firstName(user.getFirstName())
                .lastName(user.getLastName())
                .phone(user.getPhone())
                .dateOfBirth(user.getDateOfBirth())
                .gender(user.getGender())
                .address(user.getAddress())
                .avatarUrl(user.getAvatarUrl())
                .role(roles.stream().findFirst().orElse(null))
                .roles(roles)
                .permissions(permissions)
                .rolePermissions(rolePermissions)
                .build();
        return withSessionMetadata(response, refreshToken);
    }

    private AuthenticationResponse withSessionMetadata(AuthenticationResponse response, String rawRefreshToken) {
        if (rawRefreshToken != null) {
            var session = refreshTokenService.verifyRefreshToken(rawRefreshToken).getSession();
            response.setRememberMe(session.isRememberMe());
            response.setSessionExpiresAt(session.getExpiresAt());
        }
        return response;
    }

    private Set<String> resolveRoles(User user) {
        if (user.getRoles() == null || user.getRoles().isEmpty()) {
            return new LinkedHashSet<>();
        }

        return user.getRoles().stream()
                .map(Role::getName)
                .filter(StringUtils::hasText)
                .map(this::normalizeRoleName)
                .sorted()
                .collect(Collectors.toCollection(LinkedHashSet::new));
    }

    private Set<String> resolvePermissions(User user) {
        if (user.getRoles() == null || user.getRoles().isEmpty()) {
            return new LinkedHashSet<>();
        }

        return user.getRoles().stream()
                .filter(role -> role.getPermissions() != null)
                .flatMap(role -> role.getPermissions().stream())
                .map(permission -> permission.getCode())
                .filter(StringUtils::hasText)
                .map(String::trim)
                .sorted()
                .collect(Collectors.toCollection(LinkedHashSet::new));
    }

    private Map<String, Set<String>> resolveRolePermissions(User user, Set<String> sortedRoles) {
        Map<String, Set<String>> rolePermissions = new LinkedHashMap<>();

        if (user.getRoles() != null) {
            Map<String, Role> rolesByName = user.getRoles().stream()
                    .filter(role -> StringUtils.hasText(role.getName()))
                    .collect(Collectors.toMap(
                            role -> normalizeRoleName(role.getName()),
                            role -> role,
                            (first, second) -> first,
                            LinkedHashMap::new
                    ));

            for (String roleName : sortedRoles) {
                Role role = rolesByName.get(roleName);
                if (role != null) {
                    rolePermissions.put(roleName, mapRolePermissions(role));
                }
            }
        }

        if (sortedRoles.contains("ADMIN")) {
            includePreviewRolePermissions(rolePermissions, "TRAINEE");
            includePreviewRolePermissions(rolePermissions, "INSTRUCTOR");
        }

        return rolePermissions;
    }

    private void includePreviewRolePermissions(Map<String, Set<String>> rolePermissions, String roleName) {
        if (rolePermissions.containsKey(roleName)) {
            return;
        }

        roleRepository.findByName(roleName)
                .ifPresent(role -> rolePermissions.put(roleName, mapRolePermissions(role)));
    }

    private Set<String> mapRolePermissions(Role role) {
        if (role.getPermissions() == null || role.getPermissions().isEmpty()) {
            return new LinkedHashSet<>();
        }

        return role.getPermissions().stream()
                .map(permission -> permission.getCode())
                .filter(StringUtils::hasText)
                .map(String::trim)
                .sorted()
                .collect(Collectors.toCollection(LinkedHashSet::new));
    }

    private String normalizeRoleName(String roleName) {
        return roleName.trim().toUpperCase();
    }
}
