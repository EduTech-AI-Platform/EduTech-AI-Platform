package fa.training.userservice.usermanagement.notification;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import java.time.LocalDateTime;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class UserAccountCreatedEmailListener {

    UserAccountEmailService emailService;
    UserRepository userRepository;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onAccountCreated(UserAccountCreatedEvent event) {
        try {
            emailService.sendAccountCreated(event);
            updateEmailState(event.userId(), InvitationEmailStatus.SENT, null);
        } catch (Exception exception) {
            updateEmailState(event.userId(), InvitationEmailStatus.FAILED, exception.getMessage());
            log.error(
                    "User {} was created, but its account setup email could not be prepared or delivered",
                    event.userId(),
                    exception
            );
        }
    }

    private void updateEmailState(Long userId, InvitationEmailStatus status, String error) {
        userRepository.findById(userId).ifPresent(user -> {
            user.setInvitationEmailStatus(status);
            user.setInvitationEmailAttempts(user.getInvitationEmailAttempts() + 1);
            String clean = error == null ? null : error.replaceAll("[\\r\\n\\t]", " ").replaceAll("\\s+", " ").trim()
                    .replaceAll("(?i)(password|token|secret|credential)\\s*[=:]\\s*[^ ,;]+", "$1=[redacted]");
            user.setInvitationEmailLastError(clean == null ? null : clean.substring(0, Math.min(500, clean.length())));
            if (status == InvitationEmailStatus.SENT) user.setInvitationEmailLastError(null);
            user.setInvitationEmailUpdatedAt(LocalDateTime.now());
            userRepository.save(user);
        });
    }
}
