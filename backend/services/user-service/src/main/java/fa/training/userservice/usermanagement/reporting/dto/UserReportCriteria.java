package fa.training.userservice.usermanagement.reporting.dto;

import fa.training.userservice.usermanagement.rbac.user.UserStatus;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/** Dates use the same local calendar as BaseEntity.createdAt (Asia/Ho_Chi_Minh in this project). */
public record UserReportCriteria(@Positive Long departmentId, boolean includeDescendants,
        @Positive Long roleId, UserStatus status, Boolean setupCompleted,
        LocalDate createdFrom, LocalDate createdTo, @Size(max = 200) String search) {
    public UserReportCriteria {
        search = search == null || search.isBlank() ? null : search.trim();
    }
}
