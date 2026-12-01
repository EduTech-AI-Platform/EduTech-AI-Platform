package fa.training.notificationservice.service;

import fa.training.notificationservice.dto.DispatchResult;
import fa.training.notificationservice.messaging.EmailRequested;

public interface EmailDispatchService {
    DispatchResult dispatch(EmailRequested request);
}
