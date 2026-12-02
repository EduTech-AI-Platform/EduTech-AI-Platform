package fa.training.userservice.usermanagement.reporting.dto;
import java.time.Instant;
import java.util.List;
public record UserReportSummaryDTO(long totalUsers, List<Group> statuses, List<Group> departments, Instant generatedAt) {
    public record Group(String key, String label, long count) {}
}
