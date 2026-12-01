package org.example.gradingservice.repository;

import jakarta.persistence.LockModeType;
import org.example.gradingservice.domain.ReviewAllocationLock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;

public interface ReviewAllocationLockRepository extends JpaRepository<ReviewAllocationLock, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select l from ReviewAllocationLock l where l.tenantId = :tenant")
    Optional<ReviewAllocationLock> lockTenant(@Param("tenant") Long tenantId);
}
