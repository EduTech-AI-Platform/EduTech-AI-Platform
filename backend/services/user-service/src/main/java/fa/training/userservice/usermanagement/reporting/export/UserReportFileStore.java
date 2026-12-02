package fa.training.userservice.usermanagement.reporting.export;
import java.nio.file.Path;
public interface UserReportFileStore {
    Path target(String key);
    byte[] read(String key);
    void delete(String key);
    void cleanOrphans();
}
