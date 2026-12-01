package fa.training.attemptservice.repository;

import fa.training.attemptservice.domain.AnomalySignal;
import fa.training.attemptservice.enums.MonitoringPermission;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import jakarta.persistence.LockModeType;

public interface AnomalySignalRepository extends JpaRepository<AnomalySignal, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from AnomalySignal s where s.id = :id")
    Optional<AnomalySignal> findByIdForUpdate(@Param("id") UUID id);

    boolean existsByIdAndMonitoring_Config_Permissions_UserIdAndMonitoring_Config_Permissions_Permission(
            UUID id, UUID userId, MonitoringPermission permission);

    List<AnomalySignal> findAllBySourceEvent_Id(UUID sourceEventId);

    Page<AnomalySignal> findDistinctByMonitoring_Config_Permissions_UserIdAndMonitoring_Config_Permissions_PermissionIn(
            UUID userId, List<MonitoringPermission> permissions, Pageable pageable);

    Optional<AnomalySignal> findDistinctByIdAndMonitoring_Config_Permissions_UserIdAndMonitoring_Config_Permissions_PermissionIn(
            UUID id, UUID userId, List<MonitoringPermission> permissions);

    boolean existsByMonitoring_IdAndRule_IdAndDetectionKey(
            UUID monitoringId,
            UUID ruleId,
            String detectionKey
    );
}
