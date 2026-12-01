package fa.training.notificationservice.repository;

import fa.training.notificationservice.domain.EmailAttempt;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface EmailAttemptRepository extends JpaRepository<EmailAttempt, UUID> {
    Optional<EmailAttempt> findByMessageId(UUID messageId);

    @Modifying(clearAutomatically = true)
    @Query("""
                UPDATE EmailAttempt ea
                SET ea.status = fa.training.notificationservice.enums.EmailStatus.SENDING,
                            ea.attemptCount = ea.attemptCount + 1, ea.updatedAt = :now
                WHERE ea.id = :id AND (ea.status = fa.training.notificationservice.enums.EmailStatus.QUEUED
                            OR (ea.status = fa.training.notificationservice.enums.EmailStatus.SENDING AND ea.updatedAt < :staleBefore))
            """)
    int claim(@Param("id") UUID id, @Param("now") Instant now, @Param("staleBefore") Instant staleBefore);

    @Modifying(clearAutomatically = true)
    @Query("""
                UPDATE EmailAttempt ea
                SET ea.status = fa.training.notificationservice.enums.EmailStatus.SENT, ea.sentAt = :now
                            , ea.lastError = null, ea.updatedAt = :now
                WHERE ea.id = :id AND ea.status = fa.training.notificationservice.enums.EmailStatus.SENDING
            """)
    int markSent(@Param("id") UUID id, @Param("now") Instant now);

    @Modifying(clearAutomatically = true)
    @Query("""
                UPDATE EmailAttempt ea
                SET ea.status = fa.training.notificationservice.enums.EmailStatus.QUEUED
                            , ea.lastError = :error, ea.updatedAt = :now
                WHERE ea.id = :id AND ea.status = fa.training.notificationservice.enums.EmailStatus.SENDING
            """
    )
    int markForRetry(@Param("id") UUID id, @Param("error") String error, @Param("now") Instant now);

    @Modifying(clearAutomatically = true)
    @Query("""
                UPDATE EmailAttempt ea
                SET ea.status = fa.training.notificationservice.enums.EmailStatus.FAILED,
                            ea.lastError = :error, ea.updatedAt = :now
                WHERE ea.id = :id AND ea.status = fa.training.notificationservice.enums.EmailStatus.SENDING
            """)
    int markFailed(@Param("id") UUID id, @Param("error") String error, @Param("now") Instant now);
}
