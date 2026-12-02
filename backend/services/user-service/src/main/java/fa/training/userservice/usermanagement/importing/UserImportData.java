package fa.training.userservice.usermanagement.importing;

import java.util.List;

/**
 * One validated Users-sheet row, stored as JSON on the import row.
 * {@code userType} is null for rows previewed before the User Type column existed.
 */
public record UserImportData(
        String userCode,
        String email,
        String firstName,
        String lastName,
        String phone,
        String dateOfBirth,
        String gender,
        String address,
        List<String> roles,
        List<String> departmentCodes,
        String userType
) {
    public UserImportData withDepartmentCodes(List<String> codes) {
        return new UserImportData(userCode, email, firstName, lastName, phone, dateOfBirth, gender, address, roles, codes, userType);
    }
}
