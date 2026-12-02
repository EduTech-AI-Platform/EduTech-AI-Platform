package fa.training.userservice.usermanagement.importing;

import java.util.List;

public record UserImportRowDTO(
        Long id,
        int rowNumber,
        String email,
        UserImportRowStatus status,
        List<UserImportError> errors,
        Long userId,
        String invitationEmailStatus,
        List<String> departmentCodes,
        String userType
) { }
