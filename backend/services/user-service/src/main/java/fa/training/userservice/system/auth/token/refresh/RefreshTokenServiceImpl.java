package fa.training.userservice.system.auth.token.refresh;

import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.security.UserPrincipal;
import fa.training.userservice.system.auth.util.DeviceUtil;
import fa.training.userservice.system.auth.util.TokenUtil;
import fa.training.userservice.usermanagement.rbac.role.Role;
import fa.training.userservice.usermanagement.rbac.role.RoleRepository;
import fa.training.userservice.usermanagement.rbac.user.User;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.transaction.Transactional;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.experimental.NonFinal;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import fa.training.userservice.system.auth.session.LoginSession;
import fa.training.userservice.system.auth.session.LoginSessionService;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import org.springframework.security.authentication.BadCredentialsException;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RefreshTokenServiceImpl implements RefreshTokenService {

    JwtEncoder jwtEncoder;
    JwtDecoder jwtDecoder;
    RefreshTokenRepository refreshTokenRepository;
    RoleRepository roleRepository;
    LoginSessionService sessions;
    EntityManager entityManager;

    @NonFinal
    @Value("${jwt.access-token.duration}")
    long accessExpirationSeconds;

    @NonFinal
    @Value("${app.auth.remember-me.duration-seconds:${jwt.refresh-token.duration}}")
    long refreshExpirationSeconds;

    @NonFinal
    @Value("${app.auth.session.duration-seconds:28800}")
    long sessionExpirationSeconds;

    @Override
    public Jwt decodeAccessToken(String accessToken) {
        return jwtDecoder.decode(accessToken);
    }

    @Override
    @Transactional
    public String generateAccessToken(Authentication authentication, String rawRefreshToken) {
        RefreshToken refresh = verifyRefreshToken(rawRefreshToken);
        if (!refresh.getUser().getEmail().equals(authentication.getName()))
            throw new BadCredentialsException("Invalid session owner");

        Instant now = Instant.now();

        JwtClaimsSet.Builder claimsBuilder = JwtClaimsSet.builder()
                .issuer("rbac-api")
                .issuedAt(now)
                .expiresAt(now.plusSeconds(accessExpirationSeconds))
                .subject(authentication.getName())
                .claim("type", "AccessToken")
                .claim("sid", refresh.getSession().getId().toString());

        if (authentication.getPrincipal() instanceof UserPrincipal principal) {
            User user = principal.getUser();
            Set<String> roles = resolveRoles(user);

            claimsBuilder.claim("roles", roles);
            if (user.getId() != null) claimsBuilder.claim("uid", user.getId());
            if (user.getUserCode() != null) claimsBuilder.claim("userCode", user.getUserCode());
            if (user.getEmail() != null) claimsBuilder.claim("email", user.getEmail());
            if (user.getFirstName() != null) claimsBuilder.claim("firstName", user.getFirstName());
            if (user.getLastName() != null) claimsBuilder.claim("lastName", user.getLastName());
            if (!roles.isEmpty()) claimsBuilder.claim("role", roles.iterator().next());
        }

        JwtClaimsSet claims = claimsBuilder.build();

        return jwtEncoder.encode(JwtEncoderParameters.from(claims)).getTokenValue();
    }

    @Override
    @Transactional
    public String createRefreshToken(User user) {
        // Existing callers, including Google sign-in, retain their prior persistent-session behavior.
        return createRefreshToken(user, true);
    }

    @Override
    @Transactional
    public String createRefreshToken(User user, boolean rememberMe) {
        String deviceInfo = null;
        String ipAddress = null;

        RequestAttributes attribs = RequestContextHolder.getRequestAttributes();
        if (attribs instanceof ServletRequestAttributes servletAttributes) {
            HttpServletRequest request = servletAttributes.getRequest();
            String userAgent = request.getHeader("User-Agent");
            deviceInfo = DeviceUtil.parseDeviceInfo(userAgent);
            ipAddress = DeviceUtil.extractClientIp(request);
        }

        return createRefreshToken(user, deviceInfo, ipAddress, rememberMe);
    }

    @Override
    @Transactional
    public String createRefreshToken(User user, String deviceInfo, String ipAddress) {
        return createRefreshToken(user, deviceInfo, ipAddress, true);
    }

    @Override
    @Transactional
    public String createRefreshToken(User user, String deviceInfo, String ipAddress, boolean rememberMe) {
        long lifetime = rememberMe ? refreshExpirationSeconds : sessionExpirationSeconds;
        if (lifetime <= 0) throw new IllegalStateException("Session duration must be positive");
        var session = sessions.create(user, Instant.now().plusSeconds(lifetime), deviceInfo, ipAddress, rememberMe);
        return persistRefreshToken(user, deviceInfo, ipAddress, session);
    }

    private String persistRefreshToken(User user, String deviceInfo, String ipAddress,
                                       LoginSession session) {
        String rawToken = UUID.randomUUID().toString() + UUID.randomUUID();

        RefreshToken token = RefreshToken.builder()
                .tokenHash(TokenUtil.hash(rawToken))
                .user(user)
                .expiryDate(session.getExpiresAt())
                .session(session)
                .revoked(false)
                .deviceInfo(deviceInfo)
                .ipAddress(ipAddress)
                .build();

        refreshTokenRepository.save(token);

        return rawToken;
    }

    @Override
    @Transactional
    public RefreshToken verifyRefreshToken(String rawToken) {
        String hash = TokenUtil.hash(rawToken);

        RefreshToken token = refreshTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> new BadCredentialsException("Invalid refresh token"));

        if (token.isRevoked()) {
            throw new BadCredentialsException("Refresh token has been revoked");
        }

        if (token.getExpiryDate().isBefore(Instant.now())) {
            token.setRevoked(true);
            refreshTokenRepository.save(token);

            throw new BadCredentialsException("Refresh token has expired");
        }

        sessions.assertActive(token.getSession());
        return token;
    }

    @Override
    @Transactional
    public String rotateRefreshToken(RefreshToken oldToken) {
        var session = sessions.prepareRotation(oldToken.getSession());
        entityManager.refresh(oldToken, LockModeType.PESSIMISTIC_WRITE);
        if (oldToken.isRevoked() || !oldToken.getExpiryDate().isAfter(Instant.now()))
            throw new BadCredentialsException("Refresh token is no longer valid");
        oldToken.setRevoked(true);
        refreshTokenRepository.save(oldToken);

        String deviceInfo = oldToken.getDeviceInfo();
        String ipAddress = oldToken.getIpAddress();

        RequestAttributes attribs = RequestContextHolder.getRequestAttributes();
        if (attribs instanceof ServletRequestAttributes servletAttributes) {
            HttpServletRequest request = servletAttributes.getRequest();
            String userAgent = request.getHeader("User-Agent");
            if (userAgent != null && !userAgent.isBlank()) {
                deviceInfo = DeviceUtil.parseDeviceInfo(userAgent);
            }
            String newIp = DeviceUtil.extractClientIp(request);
            if (newIp != null && !newIp.isBlank()) {
                ipAddress = newIp;
            }
        }

        return persistRefreshToken(oldToken.getUser(), deviceInfo, ipAddress, session);
    }

    @Override
    @Transactional
    public void revokeRefreshToken(String rawToken) {
        String hash = TokenUtil.hash(rawToken);

        refreshTokenRepository.findByTokenHash(hash)
                .ifPresent(token -> {
                    if (token.getSession() != null) sessions.revoke(token.getUser().getId(), token.getSession().getId(),
                            token.getUser().getId(), "Signed out");
                    token.setRevoked(true);
                    refreshTokenRepository.save(token);
                });
    }

    @Override
    @Transactional
    public void revokeAllRefreshTokens(Long userId) {
        sessions.revokeAll(userId, null, userId, "Password reset");
        List<RefreshToken> tokens = refreshTokenRepository.findAllByUserId(userId);

        tokens.forEach(t -> t.setRevoked(true));

        refreshTokenRepository.saveAll(tokens);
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
