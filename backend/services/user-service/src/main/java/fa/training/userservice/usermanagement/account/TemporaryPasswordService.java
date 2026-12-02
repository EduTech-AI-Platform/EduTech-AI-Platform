package fa.training.userservice.usermanagement.account;

import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.usermanagement.rbac.user.User;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import java.text.Normalizer;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/** Initial credentials for new administrator-created and imported accounts; never log or persist the raw value. */
@Service
@RequiredArgsConstructor
public class TemporaryPasswordService {
    private final PasswordEncoder passwordEncoder;
    @Value("${app.usermanagement.temporary-password.duration-seconds:172800}")
    private long durationSeconds;

    public String generate(String firstName, LocalDate dateOfBirth) {
        if (firstName == null || dateOfBirth == null || !dateOfBirth.isBefore(LocalDate.now()))
            throw new BadRequestException("A valid name and past date of birth are required for the initial password");
        String name = Normalizer.normalize(firstName.strip(), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "").replace('đ', 'd').replace('Đ', 'D');
        String[] words = name.split("\\s+");
        String givenName = words[words.length - 1].replaceAll("[^a-zA-Z]", "").toLowerCase(Locale.ROOT);
        if (givenName.isEmpty()) throw new BadRequestException("First name must contain Latin letters for the initial password rule");
        // Keep BCrypt input below its byte limit even for unusually long names.
        givenName = givenName.substring(0, Math.min(givenName.length(), 50));
        return Character.toUpperCase(givenName.charAt(0)) + givenName.substring(1)
                + dateOfBirth.format(DateTimeFormatter.ofPattern("ddMMyyyy")) + "@";
    }

    public String forInvitation(User user) {
        if (!user.isPasswordChangeRequired() || user.getTemporaryPasswordExpiresAt() == null
                || !user.getTemporaryPasswordExpiresAt().isAfter(Instant.now()))
            throw new BadRequestException("Temporary credentials have expired or are no longer valid");
        String raw = generate(user.getFirstName(), user.getDateOfBirth());
        if (!passwordEncoder.matches(raw, user.getPasswordHash()))
            throw new BadRequestException("Account details no longer match the initial credentials");
        return raw;
    }

    public void initialize(User user) {
        user.setPasswordHash(passwordEncoder.encode(generate(user.getFirstName(), user.getDateOfBirth())));
        user.setPasswordChangeRequired(true);
        user.setTemporaryPasswordExpiresAt(Instant.now().plusSeconds(durationSeconds));
    }
}
