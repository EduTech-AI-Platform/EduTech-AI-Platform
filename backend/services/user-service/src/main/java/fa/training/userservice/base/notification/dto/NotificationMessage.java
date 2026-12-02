package fa.training.userservice.base.notification.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NotificationMessage implements Serializable {

    @Builder.Default
    private String id = UUID.randomUUID().toString();

    private Long dbId;

    @Builder.Default
    private String type = "GENERAL";

    private String title;

    private String message;

    @Builder.Default
    private NotificationSeverity severity = NotificationSeverity.INFO;

    @Builder.Default
    @JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ss")
    private LocalDateTime timestamp = LocalDateTime.now();

    private Long targetUserId;

    private String targetUserEmail;

    private String targetRole;

    private String targetPermission;

    private String actionUrl;

    private Map<String, Object> metadata;

    @Builder.Default
    private Boolean read = false;

    @JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ss")
    private LocalDateTime readAt;
}
