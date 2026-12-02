package fa.training.userservice.usermanagement.notification;

import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.exception.ResourceNotFoundException;
import fa.training.userservice.usermanagement.importing.UserImportRow;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import fa.training.userservice.usermanagement.account.UserAccountStateRules;
import java.util.Objects;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class UserInvitationEmailQueueService {
    UserInvitationEmailJobRepository jobRepository;
    UserRepository userRepository;
    UserAccountEmailService emailService;

    @Transactional
    public void enqueue(User user, UserImportRow importRow) {
        if (importRow != null) {
            throw new BadRequestException("Automatic invitation emails are disabled for user imports");
        }
        user.setInvitationEmailStatus(InvitationEmailStatus.QUEUED);
        user.setInvitationEmailLastError(null);
        user.setInvitationEmailUpdatedAt(LocalDateTime.now());
        userRepository.save(user);
        jobRepository.save(UserInvitationEmailJob.builder()
                .user(user)
                .status(InvitationEmailJobStatus.QUEUED)
                .attempts(0)
                .nextAttemptAt(LocalDateTime.now())
                .build());
    }

    @Transactional
    public void resend(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
        if (!UserAccountStateRules.canCompleteSetup(user)) {
            throw new BadRequestException("Only invited accounts can receive setup invitations");
        }
        UserInvitationEmailJob job = jobRepository.findFirstByUserIdOrderByCreatedAtDesc(userId)
                .orElseGet(() -> UserInvitationEmailJob.builder().user(user).attempts(0).build());
        // Import-created jobs belong to the old automatic flow. Keep their history;
        // an explicit admin invitation uses a separate job without an import row.
        if (job.getImportRow() != null) {
            if (job.getStatus() == InvitationEmailJobStatus.QUEUED) cancelImportInvitation(job);
            job = UserInvitationEmailJob.builder().user(user).attempts(0).build();
        }
        job.setStatus(InvitationEmailJobStatus.QUEUED);
        job.setAttempts(0);
        job.setNextAttemptAt(LocalDateTime.now());
        job.setLastError(null);
        jobRepository.save(job);
        user.setInvitationEmailStatus(InvitationEmailStatus.QUEUED);
        user.setInvitationEmailAttempts(0);
        user.setInvitationEmailLastError(null);
        user.setInvitationEmailUpdatedAt(LocalDateTime.now());
        userRepository.save(user);
    }

    @Scheduled(fixedDelayString = "${app.usermanagement.invitation-queue-delay-ms:5000}")
    @Transactional
    public void deliverDueInvitations() {
        List<UserInvitationEmailJob> due = jobRepository.findByStatusAndNextAttemptAtLessThanEqualOrderByNextAttemptAtAsc(
                InvitationEmailJobStatus.QUEUED, LocalDateTime.now(), PageRequest.of(0, 20));
        for (UserInvitationEmailJob job : due) {
            deliver(job);
        }
    }

    private void deliver(UserInvitationEmailJob job) {
        // Do not send automatic import invitations queued by older application versions.
        if (job.getImportRow() != null) {
            cancelImportInvitation(job);
            return;
        }
        User user = job.getUser();
        if (!UserAccountStateRules.canCompleteSetup(user)) {
            job.setStatus(InvitationEmailJobStatus.FAILED);
            job.setLastError("Account state no longer permits invitation delivery");
            user.setInvitationEmailStatus(InvitationEmailStatus.FAILED);
            user.setInvitationEmailLastError(job.getLastError());
            user.setInvitationEmailUpdatedAt(LocalDateTime.now());
            userRepository.save(user);
            jobRepository.save(job);
            return;
        }
        try {
            emailService.sendAccountCreated(new UserAccountCreatedEvent(
                    user.getId(), user.getEmail(), user.getFullName()));
            job.setAttempts(job.getAttempts() + 1);
            job.setStatus(InvitationEmailJobStatus.SENT);
            job.setLastError(null);
            user.setInvitationEmailStatus(InvitationEmailStatus.SENT);
            user.setInvitationEmailAttempts(job.getAttempts());
            user.setInvitationEmailLastError(null);
        } catch (Exception exception) {
            int attempts = job.getAttempts() + 1;
            job.setAttempts(attempts);
            job.setLastError(cleanError(exception));
            user.setInvitationEmailAttempts(attempts);
            user.setInvitationEmailLastError(job.getLastError());
            if (attempts < 3) {
                // Back off for 30 seconds after the first failure, then 2 minutes.
                long delaySeconds = attempts == 1 ? 30 : 120;
                job.setStatus(InvitationEmailJobStatus.QUEUED);
                job.setNextAttemptAt(LocalDateTime.now().plusSeconds(delaySeconds));
                user.setInvitationEmailStatus(InvitationEmailStatus.QUEUED);
            } else {
                job.setStatus(InvitationEmailJobStatus.FAILED);
                user.setInvitationEmailStatus(InvitationEmailStatus.FAILED);
            }
            log.warn("Invitation email attempt {} failed for user {}", attempts, user.getId());
        }
        user.setInvitationEmailUpdatedAt(LocalDateTime.now());
        userRepository.save(user);
        jobRepository.save(job);
    }

    private void cancelImportInvitation(UserInvitationEmailJob job) {
        job.setStatus(InvitationEmailJobStatus.CANCELLED);
        job.setLastError("Automatic invitation emails are disabled for user imports");
        job.getImportRow().setInvitationEmailStatus(InvitationEmailStatus.NOT_SENT.name());
        jobRepository.save(job);
        // An older import job must not overwrite a newer, manually requested invitation.
        boolean latest = jobRepository.findFirstByUserIdOrderByCreatedAtDesc(job.getUser().getId())
                .map(current -> Objects.equals(current.getId(), job.getId())).orElse(false);
        User user = job.getUser();
        if (latest && user.getInvitationEmailStatus() == InvitationEmailStatus.QUEUED) {
            user.setInvitationEmailStatus(InvitationEmailStatus.NOT_SENT);
            user.setInvitationEmailLastError(null);
            user.setInvitationEmailUpdatedAt(LocalDateTime.now());
            userRepository.save(user);
        }
    }

    private String cleanError(Exception exception) {
        String message = exception.getMessage();
        if (message == null || message.isBlank()) {
            return exception.getClass().getSimpleName();
        }
        String clean = message.replaceAll("[\\r\\n\\t]", " ").replaceAll("\\s+", " ").trim()
                .replaceAll("(?i)(password|token|secret|credential)\\s*[=:]\\s*[^ ,;]+", "$1=[redacted]");
        return clean.substring(0, Math.min(500, clean.length()));
    }
}
