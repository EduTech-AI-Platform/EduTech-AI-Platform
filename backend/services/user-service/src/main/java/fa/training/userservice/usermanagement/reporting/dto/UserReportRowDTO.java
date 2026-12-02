package fa.training.userservice.usermanagement.reporting.dto;

import java.time.LocalDateTime;
import java.time.Instant;
import java.util.List;
public record UserReportRowDTO(Long id, String traineeCode, String firstName, String lastName,
        String email, String status, List<String> departments, List<String> roles,
        LocalDateTime createdAt, Instant accountSetupCompletedAt) {}
