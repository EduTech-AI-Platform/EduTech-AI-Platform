package fa.training.userservice.usermanagement.reporting.dto;
import fa.training.userservice.usermanagement.reporting.export.UserReportExportJob;
import java.time.Instant;
public record UserReportExportJobDTO(Long id, String kind, UserReportCriteria criteria, String state, Instant createdAt,
        Instant generatedAt, Instant expiresAt, long rowCount, String error) {
    public static UserReportExportJobDTO from(UserReportExportJob job, UserReportExportRequest request) {
        String state = job.getState().name();
        if (job.getExpiresAt() != null && !job.getExpiresAt().isAfter(Instant.now())) state = "EXPIRED";
        return new UserReportExportJobDTO(job.getId(), request.kind().name(), request.criteria(), state, job.getCreatedAt(), job.getGeneratedAt(),
                job.getExpiresAt(), job.getRowCount(), job.getError());
    }
}
