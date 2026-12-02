package fa.training.userservice.base.notification.event;

import fa.training.userservice.base.notification.dto.NotificationMessage;
import lombok.Getter;
import org.springframework.context.ApplicationEvent;

@Getter
public class LiveNotificationEvent extends ApplicationEvent {

    private final NotificationMessage notification;

    public LiveNotificationEvent(Object source, NotificationMessage notification) {
        super(source);
        this.notification = notification;
    }

    public LiveNotificationEvent(NotificationMessage notification) {
        super(notification);
        this.notification = notification;
    }
}
