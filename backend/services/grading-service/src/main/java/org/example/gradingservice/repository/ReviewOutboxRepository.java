package org.example.gradingservice.repository;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.example.gradingservice.domain.ReviewOutboxEvent;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

public interface ReviewOutboxRepository extends Repository<ReviewOutboxEvent, UUID> {
    ReviewOutboxEvent save(ReviewOutboxEvent event);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from ReviewOutboxEvent e where e.eventType = 'REVIEW_CHECK_REQUESTED' and e.publishedAt is null and e.nextAttemptAt <= :now order by e.occurredAt,e.id")
    List<ReviewOutboxEvent> lockPendingNotifications(@Param("now") Instant now, Pageable pageable);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from ReviewOutboxEvent e where e.publishedAt is null and e.nextAttemptAt <= :now order by e.occurredAt, e.id")
    List<ReviewOutboxEvent> lockPending(@Param("now") Instant now, Pageable pageable);
}
