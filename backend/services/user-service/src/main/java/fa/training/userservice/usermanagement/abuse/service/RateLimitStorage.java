package fa.training.userservice.usermanagement.abuse.service;

public interface RateLimitStorage {

    int recordAndCount(String key, long windowMs);

    boolean isBlocked(String key);

    void block(String key, long durationMs);

    default void unblock(String key) {
    }

    default boolean isUsingRedis() {
        return false;
    }

    /**
     * Tries to record that a warning was triggered for this key during the current sliding window.
     * Returns true ONLY for the first warning within windowMs.
     */
    boolean tryAcquireWindowWarningPermission(String key, long windowMs);

    void clearAll();
}
