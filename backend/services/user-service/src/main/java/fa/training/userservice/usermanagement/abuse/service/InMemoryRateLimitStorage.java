package fa.training.userservice.usermanagement.abuse.service;

import fa.training.userservice.base.redis.RedisService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class InMemoryRateLimitStorage implements RateLimitStorage {

    private final RedisService redisService;
    private final Map<String, Deque<Long>> requestHistory = new ConcurrentHashMap<>();
    private final Map<String, Long> blockedUntil = new ConcurrentHashMap<>();
    private final Map<String, Long> warningTriggeredAt = new ConcurrentHashMap<>();

    @Autowired
    public InMemoryRateLimitStorage(@Autowired(required = false) RedisService redisService) {
        this.redisService = redisService;
    }

    @Override
    public boolean isUsingRedis() {
        return redisService != null && redisService.isAvailable();
    }

    @Override
    public int recordAndCount(String key, long windowMs) {
        if (redisService != null) {
            int redisCount = redisService.recordSlidingWindow("rate_limit:" + key, windowMs);
            if (redisCount >= 0) {
                return redisCount;
            }
        }

        long now = Instant.now().toEpochMilli();
        long cutoff = now - windowMs;

        Deque<Long> timestamps = requestHistory.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (timestamps) {
            timestamps.addLast(now);
            while (!timestamps.isEmpty() && timestamps.peekFirst() < cutoff) {
                timestamps.pollFirst();
            }
            return timestamps.size();
        }
    }

    @Override
    public boolean isBlocked(String key) {
        if (redisService != null && redisService.isBlocked("rate_limit:block:" + key)) {
            return true;
        }

        Long until = blockedUntil.get(key);
        if (until == null) {
            return false;
        }
        if (Instant.now().toEpochMilli() >= until) {
            blockedUntil.remove(key);
            return false;
        }
        return true;
    }

    @Override
    public void block(String key, long durationMs) {
        if (redisService != null) {
            redisService.block("rate_limit:block:" + key, durationMs);
        }
        long until = Instant.now().toEpochMilli() + durationMs;
        blockedUntil.put(key, until);
    }

    @Override
    public void unblock(String key) {
        if (redisService != null) {
            redisService.delete("rate_limit:block:" + key);
            redisService.delete("rate_limit:" + key);
            redisService.delete("rate_limit:warn:" + key);
        }
        blockedUntil.remove(key);
        requestHistory.remove(key);
        warningTriggeredAt.remove(key);
        for (String category : new String[]{"VIEW", "SUBMISSION", "DELETION"}) {
            String activityKey = key + ":activity:" + category;
            String warningKey = key + ":warning:" + category;
            if (redisService != null) {
                redisService.delete("rate_limit:" + activityKey);
                redisService.delete("rate_limit:warn:" + warningKey);
            }
            requestHistory.remove(activityKey);
            warningTriggeredAt.remove(warningKey);
        }
    }

    @Override
    public boolean tryAcquireWindowWarningPermission(String key, long windowMs) {
        if (redisService != null) {
            Long count = redisService.increment("rate_limit:warn:" + key, Duration.ofMillis(windowMs));
            if (count != null) {
                return count == 1;
            }
        }

        long now = Instant.now().toEpochMilli();
        Long lastTriggered = warningTriggeredAt.get(key);
        if (lastTriggered != null && (now - lastTriggered) < windowMs) {
            return false;
        }
        warningTriggeredAt.put(key, now);
        return true;
    }

    @Override
    public void clearAll() {
        requestHistory.clear();
        blockedUntil.clear();
        warningTriggeredAt.clear();
    }
}
