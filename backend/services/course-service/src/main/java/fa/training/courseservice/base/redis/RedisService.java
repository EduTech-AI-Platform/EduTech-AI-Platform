package fa.training.courseservice.base.redis;

import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ZSetOperations;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

@Slf4j
@Service
public class RedisService {

    private final StringRedisTemplate redisTemplate;

    @Autowired
    public RedisService(@Autowired(required = false) StringRedisTemplate redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    @PostConstruct
    public void logConnectionStatus() {
        if (isAvailable()) {
            log.info("[RedisService] Redis CONNECTED successfully -> Rate Limiting & Lockout will use REDIS storage.");
        } else {
            log.warn("[RedisService] Redis is UNAVAILABLE -> Automatically falling back to IN-MEMORY (RAM) storage.");
        }
    }

    public boolean isAvailable() {
        if (redisTemplate == null) {
            return false;
        }
        try {
            return Boolean.TRUE.equals(redisTemplate.execute((org.springframework.data.redis.core.RedisCallback<Boolean>) connection -> "PONG".equalsIgnoreCase(connection.ping())));
        } catch (Exception ex) {
            return false;
        }
    }

    public String get(String key) {
        if (redisTemplate == null) return null;
        try {
            return redisTemplate.opsForValue().get(key);
        } catch (Exception ex) {
            log.debug("Redis get failed for key {}: {}", key, ex.getMessage());
            return null;
        }
    }

    public void set(String key, String value, Duration timeout) {
        if (redisTemplate == null) return;
        try {
            if (timeout != null) {
                redisTemplate.opsForValue().set(key, value, timeout);
            } else {
                redisTemplate.opsForValue().set(key, value);
            }
        } catch (Exception ex) {
            log.debug("Redis set failed for key {}: {}", key, ex.getMessage());
        }
    }

    public void delete(String key) {
        if (redisTemplate == null) return;
        try {
            redisTemplate.delete(key);
        } catch (Exception ex) {
            log.debug("Redis delete failed for key {}: {}", key, ex.getMessage());
        }
    }

    public boolean hasKey(String key) {
        if (redisTemplate == null) return false;
        try {
            Boolean has = redisTemplate.hasKey(key);
            return Boolean.TRUE.equals(has);
        } catch (Exception ex) {
            log.debug("Redis hasKey failed for key {}: {}", key, ex.getMessage());
            return false;
        }
    }

    public Long increment(String key, Duration timeout) {
        if (redisTemplate == null) return null;
        try {
            Long count = redisTemplate.opsForValue().increment(key);
            if (count != null && count == 1 && timeout != null) {
                redisTemplate.expire(key, timeout);
            }
            return count;
        } catch (Exception ex) {
            log.debug("Redis increment failed for key {}: {}", key, ex.getMessage());
            return null;
        }
    }

    public int recordSlidingWindow(String key, long windowMs) {
        if (redisTemplate == null) return -1;
        try {
            long now = Instant.now().toEpochMilli();
            long cutoff = now - windowMs;
            ZSetOperations<String, String> zset = redisTemplate.opsForZSet();

            zset.removeRangeByScore(key, 0, cutoff);
            zset.add(key, now + "-" + UUID.randomUUID(), (double) now);
            redisTemplate.expire(key, Duration.ofMillis(windowMs * 2));

            Long count = zset.zCard(key);
            return count != null ? count.intValue() : 0;
        } catch (Exception ex) {
            log.debug("Redis sliding window failed for key {}: {}", key, ex.getMessage());
            return -1;
        }
    }

    public boolean isBlocked(String key) {
        return hasKey(key);
    }

    public void block(String key, long durationMs) {
        set(key, "BLOCKED", Duration.ofMillis(durationMs));
    }
}
