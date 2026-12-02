package fa.training.userservice.base.notification.entity;

import fa.training.userservice.base.crud.domain.BaseEntity;
import fa.training.userservice.base.notification.dto.NotificationSeverity;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.time.LocalDateTime;

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "notifications", indexes = {
        @Index(name = "idx_notifications_target_user", columnList = "target_user_id"),
        @Index(name = "idx_notifications_target_email", columnList = "target_user_email"),
        @Index(name = "idx_notifications_target_permission", columnList = "target_permission"),
        @Index(name = "idx_notifications_is_read", columnList = "is_read"),
        @Index(name = "idx_notifications_created_at", columnList = "created_at")
})
@FieldDefaults(level = AccessLevel.PRIVATE)
public class Notification extends BaseEntity {

    @Column(name = "message_id", length = 64)
    String messageId;

    @Column(name = "type", length = 50, nullable = false)
    @Builder.Default
    String type = "GENERAL";

    @Column(name = "title", length = 255, nullable = false)
    String title;

    @Column(name = "message", columnDefinition = "TEXT")
    String message;

    @Enumerated(EnumType.STRING)
    @Column(name = "severity", length = 20, nullable = false)
    @Builder.Default
    NotificationSeverity severity = NotificationSeverity.INFO;

    @Column(name = "target_user_id")
    Long targetUserId;

    @Column(name = "target_user_email", length = 150)
    String targetUserEmail;

    @Column(name = "target_role", length = 50)
    String targetRole;

    @Column(name = "target_permission", length = 100)
    String targetPermission;

    @Column(name = "action_url", length = 500)
    String actionUrl;

    @Column(name = "metadata_json", columnDefinition = "TEXT")
    String metadataJson;

    @Builder.Default
    @Column(name = "is_read", nullable = false)
    Boolean isRead = false;

    @Column(name = "read_at")
    LocalDateTime readAt;
}

