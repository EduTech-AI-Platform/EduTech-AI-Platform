package fa.training.userservice.system.auth.twofactor;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BackupCodeRepository extends JpaRepository<BackupCode, Long> {
    List<BackupCode> findByUserIdAndUsedFalse(Long userId);
    void deleteByUserId(Long userId);
    int countByUserIdAndUsedFalse(Long userId);
}
