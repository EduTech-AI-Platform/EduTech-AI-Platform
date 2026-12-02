package fa.training.userservice.usermanagement.rbac.user;

import fa.training.userservice.usermanagement.audit.AuditDTO;

import java.util.List;

public interface ProfileService {

    UserDTO getProfile(Long userId);

    UserDTO updateProfile(Long userId, UserDTO request, String currentRefreshToken);

    UserDTO updateProfile(Long userId, UserDTO request);

    List<UserSessionDTO> getActiveSessions(Long userId, String currentRefreshToken);

    void revokeAllSessions(Long userId);

    void revokeOtherSessions(Long userId, String currentRefreshToken);

    void revokeSession(Long userId, Long sessionId);

    boolean isCurrentSession(Long sessionId, String currentRefreshToken);

    List<AuditDTO> getUserAuditLogs(String email);

    String uploadAvatar(Long userId, org.springframework.web.multipart.MultipartFile file);
}
