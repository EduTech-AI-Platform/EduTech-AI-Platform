package fa.training.userservice.system.auth.twofactor;

import fa.training.userservice.system.auth.twofactor.dto.TwoFactorSetupResponse;
import fa.training.userservice.system.auth.twofactor.dto.TwoFactorStatusResponse;

import java.util.List;

public interface TwoFactorService {
    TwoFactorSetupResponse setup(Long userId);
    List<String> enable(Long userId, String code);
    void disable(Long userId, String code);
    boolean verify(Long userId, String code);
    boolean verifyBackupCode(Long userId, String code);
    TwoFactorStatusResponse getStatus(Long userId);
    List<String> regenerateBackupCodes(Long userId, String code);
}
