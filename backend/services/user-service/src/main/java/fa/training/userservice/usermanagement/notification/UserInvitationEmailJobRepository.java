package fa.training.userservice.usermanagement.notification;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface UserInvitationEmailJobRepository extends BaseCrudRepository<UserInvitationEmailJob, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<UserInvitationEmailJob> findByStatusAndNextAttemptAtLessThanEqualOrderByNextAttemptAtAsc(
            InvitationEmailJobStatus status,
            LocalDateTime now,
            Pageable pageable);

    Optional<UserInvitationEmailJob> findFirstByUserIdOrderByCreatedAtDesc(Long userId);

    void deleteByUserId(Long userId);
}
