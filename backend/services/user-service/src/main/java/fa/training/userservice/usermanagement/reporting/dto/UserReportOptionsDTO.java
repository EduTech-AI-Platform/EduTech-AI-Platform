package fa.training.userservice.usermanagement.reporting.dto;
import java.util.List;
public record UserReportOptionsDTO(List<Option> departments, List<Option> roles) {
    public record Option(Long id, String label) {}
}
