package fa.training.assessmentservice.repository;

import fa.training.assessmentservice.domain.AttemptGradingOutbox;
import fa.training.assessmentservice.enums.GradingDispatchStatus;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Repository
public interface AttemptGradingOutboxRepository extends JpaRepository<AttemptGradingOutbox, UUID> {

    @Query("""
            select o.attemptId from AttemptGradingOutbox o
            where o.status = :status and o.nextAttemptAt <= :now
            order by o.nextAttemptAt
            """)
    List<UUID> findDueIds(@Param("status") GradingDispatchStatus status, @Param("now") Instant now, Pageable page);
}
