package fa.training.userservice.usermanagement.importing;

import fa.training.userservice.usermanagement.rbac.user.User;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class UserExportService {

    public byte[] exportExcel(List<User> users) {
        List<String> headers = List.of(
                "User Code", "Email", "First Name", "Last Name", "Roles", "Phone",
                "Date of Birth", "Gender", "Address", "Department Codes");

        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Users");
            Row header = sheet.createRow(0);
            for (int index = 0; index < headers.size(); index++) {
                header.createCell(index).setCellValue(headers.get(index));
                sheet.setColumnWidth(index, Math.min(40 * 256,
                        Math.max(18 * 256, headers.get(index).length() * 300)));
            }

            for (int rowIndex = 0; rowIndex < users.size(); rowIndex++) {
                User user = users.get(rowIndex);
                Row row = sheet.createRow(rowIndex + 1);
                List<String> values = staticValues(user);
                for (int columnIndex = 0; columnIndex < values.size(); columnIndex++) {
                    row.createCell(columnIndex).setCellValue(values.get(columnIndex));
                }
            }
            workbook.write(output);
            return output.toByteArray();
        } catch (IOException exception) {
            throw new IllegalStateException("Could not create the user export workbook", exception);
        }
    }

    private List<String> staticValues(User user) {
        String departmentCodes = user.getDepartments() == null ? "" : user.getDepartments().stream()
                .map(department -> department.getCode())
                .filter(Objects::nonNull)
                .sorted()
                .collect(java.util.stream.Collectors.joining(", "));
        String roles = user.getRoles().stream()
                .map(role -> role.getName())
                .filter(Objects::nonNull)
                .sorted()
                .collect(java.util.stream.Collectors.joining(", "));
        return new ArrayList<>(List.of(
                Objects.toString(user.getUserCode(), ""),
                Objects.toString(user.getEmail(), ""),
                Objects.toString(user.getFirstName(), ""),
                Objects.toString(user.getLastName(), ""),
                roles,
                Objects.toString(user.getPhone(), ""),
                user.getDateOfBirth() == null ? "" : user.getDateOfBirth().toString(),
                user.getGender() == null ? "" : user.getGender().name(),
                Objects.toString(user.getAddress(), ""),
                departmentCodes));
    }
}
