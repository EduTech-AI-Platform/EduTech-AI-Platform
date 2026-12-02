package fa.training.userservice.usermanagement.reporting.dto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
public record UserReportExportRequest(@NotNull @Valid UserReportCriteria criteria, @NotNull Kind kind) {
    public enum Kind { DETAIL, STATUS, DEPARTMENT }
}
