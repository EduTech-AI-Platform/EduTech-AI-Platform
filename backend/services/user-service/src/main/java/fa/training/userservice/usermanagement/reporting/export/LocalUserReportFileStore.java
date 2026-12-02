package fa.training.userservice.usermanagement.reporting.export;
import fa.training.userservice.usermanagement.reporting.config.UserReportProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import java.nio.file.*;
import java.io.IOException;

/** Server-only files; no static handler or public storage URL. */
@Component @RequiredArgsConstructor
public class LocalUserReportFileStore implements UserReportFileStore {
    private final UserReportProperties properties;
    public Path target(String key) {
        if (key == null || !key.matches("[0-9]+-[a-f0-9-]{36}\\.xlsx")) throw new IllegalArgumentException("Invalid report key");
        try {
            Path root = Path.of(properties.getDirectory()).toAbsolutePath().normalize();
            Files.createDirectories(root);
            Path file = root.resolve(key).normalize();
            if (!file.startsWith(root) || Files.isSymbolicLink(file)) throw new IllegalArgumentException("Invalid report path");
            return file;
        } catch (IOException ex) { throw new IllegalStateException("Report storage unavailable", ex); }
    }
    public byte[] read(String key) {
        try {
            Path file = target(key);
            if (!Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS) || Files.size(file) > properties.getMaxFileBytes())
                throw new IllegalStateException("Report file unavailable");
            return Files.readAllBytes(file);
        } catch (IOException ex) { throw new IllegalStateException("Report file unavailable", ex); }
    }
    public void delete(String key) {
        if (key == null) return;
        try { Files.deleteIfExists(target(key)); }
        catch (IOException ex) { throw new IllegalStateException("Could not remove expired report", ex); }
    }
    public void cleanOrphans() {
        Path root = Path.of(properties.getDirectory()).toAbsolutePath().normalize();
        if (!Files.isDirectory(root)) return;
        var cutoff = java.time.Instant.now().minusSeconds(properties.getTtlSeconds() + properties.getLeaseSeconds());
        try (var paths = Files.list(root)) {
            for (Path file : paths.filter(p -> p.getFileName().toString().matches("[0-9]+-[a-f0-9-]{36}\\.xlsx")).toList()) {
                if (Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS)
                        && Files.getLastModifiedTime(file, LinkOption.NOFOLLOW_LINKS).toInstant().isBefore(cutoff)) delete(file.getFileName().toString());
            }
        } catch (IOException ex) { throw new IllegalStateException("Report cleanup unavailable", ex); }
    }
}
