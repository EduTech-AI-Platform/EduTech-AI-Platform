package fa.training.userservice.base.notification.repository;

import fa.training.userservice.base.notification.entity.Notification;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

@Repository
public interface NotificationRepository extends JpaRepository<Notification, Long> {

    @Query("""
            SELECT n FROM Notification n
            WHERE n.isActive = true
              AND (
                   n.targetUserId = :userId
                   OR (n.targetUserEmail IS NOT NULL AND LOWER(n.targetUserEmail) = LOWER(:email))
                   OR (n.targetRole IS NOT NULL AND UPPER(n.targetRole) IN :roles)
                   OR (n.targetPermission IS NOT NULL AND UPPER(n.targetPermission) IN :permissions)
                   OR (n.targetUserId IS NULL AND n.targetUserEmail IS NULL AND n.targetRole IS NULL AND n.targetPermission IS NULL)
              )
            ORDER BY n.createdAt DESC
            """)
    Page<Notification> findAccessibleNotifications(
            @Param("userId") Long userId,
            @Param("email") String email,
            @Param("roles") Collection<String> roles,
            @Param("permissions") Collection<String> permissions,
            Pageable pageable
    );

    @Query("""
            SELECT n FROM Notification n
            WHERE n.isActive = true
              AND n.isRead = false
              AND (
                   n.targetUserId = :userId
                   OR (n.targetUserEmail IS NOT NULL AND LOWER(n.targetUserEmail) = LOWER(:email))
                   OR (n.targetRole IS NOT NULL AND UPPER(n.targetRole) IN :roles)
                   OR (n.targetPermission IS NOT NULL AND UPPER(n.targetPermission) IN :permissions)
                   OR (n.targetUserId IS NULL AND n.targetUserEmail IS NULL AND n.targetRole IS NULL AND n.targetPermission IS NULL)
              )
            ORDER BY n.createdAt DESC
            """)
    Page<Notification> findUnreadAccessibleNotifications(
            @Param("userId") Long userId,
            @Param("email") String email,
            @Param("roles") Collection<String> roles,
            @Param("permissions") Collection<String> permissions,
            Pageable pageable
    );

    @Query("""
            SELECT COUNT(n) FROM Notification n
            WHERE n.isActive = true
              AND n.isRead = false
              AND (
                   n.targetUserId = :userId
                   OR (n.targetUserEmail IS NOT NULL AND LOWER(n.targetUserEmail) = LOWER(:email))
                   OR (n.targetRole IS NOT NULL AND UPPER(n.targetRole) IN :roles)
                   OR (n.targetPermission IS NOT NULL AND UPPER(n.targetPermission) IN :permissions)
                   OR (n.targetUserId IS NULL AND n.targetUserEmail IS NULL AND n.targetRole IS NULL AND n.targetPermission IS NULL)
              )
            """)
    long countUnreadAccessibleNotifications(
            @Param("userId") Long userId,
            @Param("email") String email,
            @Param("roles") Collection<String> roles,
            @Param("permissions") Collection<String> permissions
    );

    @Modifying
    @Query("""
            UPDATE Notification n
            SET n.isRead = true, n.readAt = :readAt
            WHERE n.isActive = true
              AND n.isRead = false
              AND (
                   n.targetUserId = :userId
                   OR (n.targetUserEmail IS NOT NULL AND LOWER(n.targetUserEmail) = LOWER(:email))
                   OR (n.targetRole IS NOT NULL AND UPPER(n.targetRole) IN :roles)
                   OR (n.targetPermission IS NOT NULL AND UPPER(n.targetPermission) IN :permissions)
                   OR (n.targetUserId IS NULL AND n.targetUserEmail IS NULL AND n.targetRole IS NULL AND n.targetPermission IS NULL)
              )
            """)
    int markAllAsReadForUser(
            @Param("userId") Long userId,
            @Param("email") String email,
            @Param("roles") Collection<String> roles,
            @Param("permissions") Collection<String> permissions,
            @Param("readAt") LocalDateTime readAt
    );

    @Query("""
            SELECT n FROM Notification n
            WHERE n.isActive = true
              AND (
                   UPPER(n.targetPermission) = 'SECURITY_ALERT_READ'
                   OR n.type IN ('ABUSE_DETECTION', 'ABUSE_WARNING')
              )
            ORDER BY n.createdAt DESC
            """)
    List<Notification> findAllSecurityAlerts();
}
