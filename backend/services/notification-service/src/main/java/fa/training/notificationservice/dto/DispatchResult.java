package fa.training.notificationservice.dto;

import fa.training.notificationservice.enums.EmailDispatchStatus;

public record DispatchResult(EmailDispatchStatus status, int retryTier) {
    public static DispatchResult sent() {
        return new DispatchResult(EmailDispatchStatus.SENT, 0);
    }

    public static DispatchResult duplicate() {
        return new DispatchResult(EmailDispatchStatus.DUPLICATE, 0);
    }

    public static DispatchResult retry(int tier) {
        return new DispatchResult(EmailDispatchStatus.RETRY, tier);
    }

    public static DispatchResult failed() {
        return new DispatchResult(EmailDispatchStatus.FAILED, 0);
    }
}
