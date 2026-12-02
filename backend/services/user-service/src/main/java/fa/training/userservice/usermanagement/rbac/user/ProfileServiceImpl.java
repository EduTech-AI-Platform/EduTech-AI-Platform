package fa.training.userservice.usermanagement.rbac.user;

import fa.training.userservice.exception.ResourceNotFoundException;
import fa.training.userservice.usermanagement.passwordpolicy.PasswordPolicyService;
import fa.training.userservice.system.auth.token.refresh.RefreshToken;
import fa.training.userservice.system.auth.token.refresh.RefreshTokenRepository;
import fa.training.userservice.system.auth.util.TokenUtil;
import fa.training.userservice.usermanagement.audit.AuditDTO;
import fa.training.userservice.usermanagement.audit.AuditMapper;
import fa.training.userservice.usermanagement.audit.AuditRepository;
import fa.training.userservice.usermanagement.rbac.instructor.Instructor;
import fa.training.userservice.usermanagement.rbac.instructor.InstructorMapper;
import fa.training.userservice.usermanagement.rbac.instructor.InstructorRepository;
import fa.training.userservice.usermanagement.rbac.skill.Skill;
import fa.training.userservice.usermanagement.rbac.skill.SkillRepository;
import fa.training.userservice.usermanagement.rbac.trainee.Trainee;
import fa.training.userservice.usermanagement.rbac.trainee.TraineeMapper;
import fa.training.userservice.usermanagement.rbac.trainee.TraineeRepository;

import fa.training.userservice.base.crud.validation.ValidationContext;
import fa.training.userservice.common.storage.OldAvatarDeleteEvent;
import fa.training.userservice.common.storage.StorageService;
import jakarta.persistence.EntityManager;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.Map;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ProfileServiceImpl implements ProfileService {

    UserRepository userRepository;
    TraineeRepository traineeRepository;
    InstructorRepository instructorRepository;
    UserMapper userMapper;
    TraineeMapper traineeMapper;
    InstructorMapper instructorMapper;
    PasswordEncoder passwordEncoder;
    RefreshTokenRepository refreshTokenRepository;
    fa.training.userservice.system.auth.session.LoginSessionService sessions;
    AuditRepository auditRepository;
    AuditMapper auditMapper;
    SkillRepository skillRepository;
    StorageService storageService;
    EntityManager entityManager;
    PasswordPolicyService passwordPolicyService;
    TransactionTemplate transactionTemplate;
    ApplicationEventPublisher eventPublisher;


    @Override
    @Transactional(readOnly = true)
    public UserDTO getProfile(Long userId) {
        if (entityManager != null) {
            entityManager.clear();
        }

        Optional<User> userOpt = userRepository.findById(userId);
        if (userOpt.isEmpty()) {
            Optional<Trainee> legacyTrainee = traineeRepository.findByUserId(userId);
            if (legacyTrainee.isPresent()) return traineeMapper.toResponse(legacyTrainee.get());
            Optional<Instructor> legacyInstructor = instructorRepository.findByUserId(userId);
            if (legacyInstructor.isPresent()) return instructorMapper.toResponse(legacyInstructor.get());
            throw new ResourceNotFoundException("User not found with id: " + userId);
        }
        User user = userOpt.get();
        Optional<Trainee> traineeOpt = traineeRepository.findByUserId(userId);
        if (traineeOpt.isPresent()) return traineeMapper.toResponse(traineeOpt.get());
        Optional<Instructor> instructorOpt = instructorRepository.findByUserId(userId);
        if (instructorOpt.isPresent()) return instructorMapper.toResponse(instructorOpt.get());
        return userMapper.toResponse(user);
    }

    @Override
    @Transactional
    public UserDTO updateProfile(Long userId, UserDTO request) {
        return updateProfile(userId, request, null);
    }

    @Override
    @Transactional
    public UserDTO updateProfile(Long userId, UserDTO request, String currentRefreshToken) {
        if (entityManager != null) {
            entityManager.clear();
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
        applyCommonUserUpdates(user, request, currentRefreshToken);
        User savedUser = userRepository.save(user);
        return buildProfileResponse(savedUser);
    }

    private UserDTO buildProfileResponse(User user) {
        Optional<Trainee> trainee = traineeRepository.findByUserId(user.getId());
        if (trainee.isPresent()) return traineeMapper.toResponse(trainee.get());
        Optional<Instructor> instructor = instructorRepository.findByUserId(user.getId());
        if (instructor.isPresent()) return instructorMapper.toResponse(instructor.get());
        return userMapper.toResponse(user);
    }

    private void applyCommonUserUpdates(User user, UserDTO request, String currentRefreshToken) {
        if (request.getEmail() != null || request.getUserCode() != null
                || request.getRoleIds() != null || request.getDepartmentIds() != null
                || request.getDepartmentId() != null || request.getStatus() != null
                ) {
            throw new fa.training.userservice.exception.BadRequestException(
                    "Profile update contains fields that can only be changed through User Management");
        }
        if (request.getFirstName() != null && !request.getFirstName().isBlank()) {
            user.setFirstName(request.getFirstName().trim());
        }

        if (request.getLastName() != null && !request.getLastName().isBlank()) {
            user.setLastName(request.getLastName().trim());
        }

        if (request.getPhone() != null) {
            user.setPhone(request.getPhone().trim());
        }

        if (request.getDateOfBirth() != null) {
            user.setDateOfBirth(request.getDateOfBirth());
        }

        if (request.getGender() != null) {
            user.setGender(request.getGender());
        }

        if (request.getAddress() != null) {
            user.setAddress(request.getAddress().trim());
        }

        if (request.getAvatarUrl() != null) {
            user.setAvatarUrl(request.getAvatarUrl().trim());
        }

        if (request.getPassword() != null && !request.getPassword().isBlank()) {
            passwordPolicyService.validatePassword(request.getPassword().trim());
            user.setPasswordHash(passwordEncoder.encode(request.getPassword().trim()));
            if (currentRefreshToken != null) {
                revokeOtherSessions(user.getId(), currentRefreshToken);
            } else {
                sessions.revokeAll(user.getId(), null, user.getId(), "Password changed");
            }
        }

        if (request.getSkillIds() != null) {
            Set<Skill> newSkills = request.getSkillIds().isEmpty()
                    ? new HashSet<>()
                    : new HashSet<>(skillRepository.findAllById(request.getSkillIds()));
            if (user.getSkills() == null) {
                user.setSkills(newSkills);
            } else {
                user.getSkills().clear();
                user.getSkills().addAll(newSkills);
            }
        }
    }


    @Override
    @Transactional(readOnly = true)
    public List<UserSessionDTO> getActiveSessions(Long userId, String currentRefreshToken) {
        Long currentId = currentSessionId(currentRefreshToken);
        return sessions.listActive(userId).stream().map(session -> UserSessionDTO.builder()
                .id(session.getId()).createdAt(session.getCreatedAt())
                .expiryDate(session.getExpiresAt()).isCurrent(java.util.Objects.equals(session.getId(), currentId))
                .deviceInfo(session.getDeviceInfo()).ipAddress(session.getIpAddress()).build()).toList();
    }

    @Override
    @Transactional
    public void revokeAllSessions(Long userId) {
        sessions.revokeAll(userId, null, userId, "User revoked all sessions");
    }

    @Override
    @Transactional
    public void revokeOtherSessions(Long userId, String currentRefreshToken) {
        Long currentId = currentSessionId(currentRefreshToken);
        if (currentId == null) throw new fa.training.userservice.exception.BadRequestException("Current session is required");
        var current = refreshTokenRepository.findByTokenHash(TokenUtil.hash(currentRefreshToken)).orElseThrow();
        if (!java.util.Objects.equals(current.getUser().getId(), userId))
            throw new org.springframework.security.access.AccessDeniedException("Invalid session owner");
        sessions.assertActive(current.getSession());
        sessions.revokeAll(userId, currentId, userId, "User revoked other sessions");
    }

    @Override
    @Transactional
    public void revokeSession(Long userId, Long sessionId) {
        sessions.revoke(userId, sessionId, userId, "User revoked session");
    }

    private Long currentSessionId(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) return null;
        return refreshTokenRepository.findByTokenHash(TokenUtil.hash(rawToken))
                .map(RefreshToken::getSession).map(fa.training.userservice.system.auth.session.LoginSession::getId).orElse(null);
    }

    @Override
    @Transactional(readOnly = true)
    public boolean isCurrentSession(Long sessionId, String currentRefreshToken) {
        return sessionId != null && sessionId.equals(currentSessionId(currentRefreshToken));
    }

    @Override
    @Transactional(readOnly = true)
    public List<AuditDTO> getUserAuditLogs(String email) {
        if (email == null || email.isBlank()) {
            return List.of();
        }
        return auditRepository.findTop50ByActorOrderByCreatedAtDesc(email).stream()
                .map(auditMapper::toResponse)
                .toList();
    }

    @Override
    public String uploadAvatar(Long userId, org.springframework.web.multipart.MultipartFile file) {
        User existingUser = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        String oldAvatarUrl = existingUser.getAvatarUrl();

        // 1. External network call to Supabase Storage outside of database transaction
        String newAvatarUrl = storageService.uploadAvatar(file, userId);

        // 2. Short database transaction to update avatarUrl
        try {
            transactionTemplate.executeWithoutResult(status -> {
                User managedUser = userRepository.findById(userId)
                        .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
                managedUser.setAvatarUrl(newAvatarUrl);
                userRepository.save(managedUser);
            });
        } catch (Exception exception) {
            // Database update failed -> delete newly uploaded avatar to avoid orphaned files
            storageService.deleteFile(newAvatarUrl);
            throw exception;
        }

        // 3. Database updated successfully -> delete old avatar asynchronously
        if (oldAvatarUrl != null && !oldAvatarUrl.isBlank() && !oldAvatarUrl.equals(newAvatarUrl)) {
            eventPublisher.publishEvent(new OldAvatarDeleteEvent(oldAvatarUrl));
        }

        return newAvatarUrl;
    }
}
