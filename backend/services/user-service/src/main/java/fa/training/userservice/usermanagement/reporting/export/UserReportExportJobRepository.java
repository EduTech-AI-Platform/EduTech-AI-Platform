package fa.training.userservice.usermanagement.reporting.export;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.domain.Pageable;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import java.util.*;
import fa.training.userservice.usermanagement.reporting.export.UserReportExportJob.State;
public interface UserReportExportJobRepository extends JpaRepository<UserReportExportJob, Long> {
    Optional<UserReportExportJob> findByActorIdAndRequestKey(Long actorId, String requestKey);
    List<UserReportExportJob> findTop50ByActorIdOrderByCreatedAtDesc(Long actorId);
    long countByActorIdAndStateIn(Long actorId, Collection<State> states);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<UserReportExportJob> findByStateAndNextAttemptAtLessThanEqualOrderByIdAsc(State state, Instant now, Pageable pageable);
    @Lock(LockModeType.PESSIMISTIC_WRITE) @Query("select j from UserReportExportJob j where j.id = :id")
    Optional<UserReportExportJob> lockById(@Param("id") Long id);
    List<UserReportExportJob> findByStateAndLeaseUntilBefore(State state, Instant time);
    List<UserReportExportJob> findByStateAndExpiresAtBefore(State state, Instant time);
}
