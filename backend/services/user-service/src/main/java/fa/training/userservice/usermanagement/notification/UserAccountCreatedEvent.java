package fa.training.userservice.usermanagement.notification;

public record UserAccountCreatedEvent(Long userId, String email, String fullName) {
}
