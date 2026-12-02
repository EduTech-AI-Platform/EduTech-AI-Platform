package fa.training.userservice.system.auth.twofactor;

import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.system.auth.twofactor.dto.TwoFactorSetupResponse;
import fa.training.userservice.system.auth.twofactor.dto.TwoFactorStatusResponse;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import com.google.zxing.BarcodeFormat;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.warrenstrange.googleauth.GoogleAuthenticator;
import com.warrenstrange.googleauth.GoogleAuthenticatorKey;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TwoFactorServiceImpl implements TwoFactorService {

    final UserRepository userRepository;
    final BackupCodeRepository backupCodeRepository;
    final TwoFactorTokenService twoFactorTokenService;
    final PasswordEncoder passwordEncoder;

    @Value("${spring.application.name:StarterApp}")
    String appName = "StarterApp";

    final GoogleAuthenticator gAuth = new GoogleAuthenticator();
    final SecureRandom secureRandom = new SecureRandom();

    private static final String BACKUP_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final int BACKUP_CODE_COUNT = 8;
    private static final int BACKUP_CODE_LENGTH = 8;

    @Override
    public TwoFactorSetupResponse setup(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BadRequestException("User not found"));

        GoogleAuthenticatorKey key = gAuth.createCredentials();
        String secret = key.getKey();

        twoFactorTokenService.storePendingSetup(userId, secret);

        String qrCodeImage = generateQrCodeImage(appName, user.getEmail(), secret);

        return new TwoFactorSetupResponse(secret, qrCodeImage);
    }

    @Override
    @Transactional
    public List<String> enable(Long userId, String code) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BadRequestException("User not found"));

        String pendingSecret = twoFactorTokenService.getPendingSetup(userId);
        if (pendingSecret == null) {
            throw new BadRequestException("No pending 2FA setup found. Please scan the QR code first.");
        }

        if (!validateTotpCode(pendingSecret, code)) {
            throw new BadRequestException("Invalid verification code. Please check your authenticator app.");
        }

        user.setTwoFactorEnabled(true);
        user.setTwoFactorSecret(pendingSecret);
        userRepository.save(user);

        twoFactorTokenService.removePendingSetup(userId);

        backupCodeRepository.deleteByUserId(userId);
        return generateAndSaveBackupCodes(user);
    }

    @Override
    @Transactional
    public void disable(Long userId, String code) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BadRequestException("User not found"));

        if (!Boolean.TRUE.equals(user.getTwoFactorEnabled())) {
            throw new BadRequestException("Two-factor authentication is not enabled.");
        }

        boolean valid = verify(userId, code);
        if (!valid) {
            valid = verifyBackupCode(userId, code);
        }
        if (!valid) {
            throw new BadRequestException("Invalid verification code.");
        }

        user.setTwoFactorEnabled(false);
        user.setTwoFactorSecret(null);
        userRepository.save(user);

        backupCodeRepository.deleteByUserId(userId);
    }

    @Override
    public boolean verify(Long userId, String code) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BadRequestException("User not found"));

        if (!Boolean.TRUE.equals(user.getTwoFactorEnabled()) || user.getTwoFactorSecret() == null) {
            return false;
        }

        return validateTotpCode(user.getTwoFactorSecret(), code);
    }

    @Override
    @Transactional
    public boolean verifyBackupCode(Long userId, String code) {
        if (code == null || code.isBlank()) {
            return false;
        }

        String normalizedInput = code.replaceAll("[\\s-]", "").toUpperCase();
        List<BackupCode> activeCodes = backupCodeRepository.findByUserIdAndUsedFalse(userId);

        for (BackupCode backupCode : activeCodes) {
            if (passwordEncoder.matches(normalizedInput, backupCode.getCodeHash())) {
                backupCode.setUsed(true);
                backupCodeRepository.save(backupCode);
                return true;
            }
        }
        return false;
    }

    @Override
    public TwoFactorStatusResponse getStatus(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BadRequestException("User not found"));

        boolean enabled = Boolean.TRUE.equals(user.getTwoFactorEnabled());
        int remaining = enabled ? backupCodeRepository.countByUserIdAndUsedFalse(userId) : 0;
        return new TwoFactorStatusResponse(enabled, remaining);
    }

    @Override
    @Transactional
    public List<String> regenerateBackupCodes(Long userId, String code) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BadRequestException("User not found"));

        if (!Boolean.TRUE.equals(user.getTwoFactorEnabled())) {
            throw new BadRequestException("Two-factor authentication is not enabled.");
        }

        if (!verify(userId, code)) {
            throw new BadRequestException("Invalid verification code.");
        }

        backupCodeRepository.deleteByUserId(userId);
        return generateAndSaveBackupCodes(user);
    }

    private boolean validateTotpCode(String secret, String code) {
        if (code == null || code.isBlank()) {
            return false;
        }
        try {
            int parsedCode = Integer.parseInt(code.trim());
            return gAuth.authorize(secret, parsedCode);
        } catch (NumberFormatException e) {
            return false;
        }
    }

    private List<String> generateAndSaveBackupCodes(User user) {
        List<String> plainCodes = new ArrayList<>();
        List<BackupCode> entities = new ArrayList<>();

        for (int i = 0; i < BACKUP_CODE_COUNT; i++) {
            StringBuilder sb = new StringBuilder();
            for (int j = 0; j < BACKUP_CODE_LENGTH; j++) {
                sb.append(BACKUP_CODE_CHARS.charAt(secureRandom.nextInt(BACKUP_CODE_CHARS.length())));
            }
            String plainCode = sb.toString();
            // Format as 4-4: e.g. ABCD-EFGH for readability
            String formatted = plainCode.substring(0, 4) + "-" + plainCode.substring(4);
            plainCodes.add(formatted);

            entities.add(BackupCode.builder()
                    .user(user)
                    .codeHash(passwordEncoder.encode(plainCode))
                    .used(false)
                    .build());
        }

        backupCodeRepository.saveAll(entities);
        return plainCodes;
    }

    private String generateQrCodeImage(String appName, String email, String secret) {
        try {
            String encodedAppName = URLEncoder.encode(appName, StandardCharsets.UTF_8).replace("+", "%20");
            String encodedEmail = URLEncoder.encode(email, StandardCharsets.UTF_8).replace("+", "%20");
            String qrUri = String.format("otpauth://totp/%s:%s?secret=%s&issuer=%s",
                    encodedAppName, encodedEmail, secret, encodedAppName);

            QRCodeWriter qrCodeWriter = new QRCodeWriter();
            BitMatrix bitMatrix = qrCodeWriter.encode(qrUri, BarcodeFormat.QR_CODE, 250, 250);
            ByteArrayOutputStream pngOutputStream = new ByteArrayOutputStream();
            MatrixToImageWriter.writeToStream(bitMatrix, "PNG", pngOutputStream);

            return "data:image/png;base64," + Base64.getEncoder().encodeToString(pngOutputStream.toByteArray());
        } catch (Exception e) {
            log.error("Failed to generate QR code for 2FA", e);
            throw new BadRequestException("Failed to generate QR code for 2FA setup");
        }
    }
}
