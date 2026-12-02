package fa.training.userservice.usermanagement.reporting.export;
import fa.training.userservice.usermanagement.reporting.dto.*;
import fa.training.userservice.usermanagement.reporting.service.UserReportQueryService.Snapshot;
import fa.training.userservice.usermanagement.reporting.config.UserReportProperties;
import lombok.RequiredArgsConstructor;
import org.apache.poi.xssf.streaming.SXSSFWorkbook;
import org.apache.poi.ss.usermodel.Sheet;
import org.springframework.stereotype.Component;
import java.nio.file.*;
import java.util.*;
import java.io.*;

@Component @RequiredArgsConstructor
public class UserReportExcelWriter {
    private final UserReportFileStore files;
    private final UserReportProperties properties;
    public void write(String key, Snapshot snapshot, UserReportExportRequest request) throws IOException {
        Path file = files.target(key);
        try (var workbook = new SXSSFWorkbook(100)) {
            try {
                Sheet metadata = workbook.createSheet("Conditions");
                row(metadata, 0, "Generated at (UTC)", snapshot.summary().generatedAt().toString());
                row(metadata, 1, "Created date filter timezone", "Asia/Ho_Chi_Minh (application local dates)");
                var c = request.criteria();
                row(metadata, 2, "Department ID", c.departmentId(), "Include descendants", c.includeDescendants());
                row(metadata, 3, "Role ID", c.roleId(), "Status", c.status());
                row(metadata, 4, "Created from", c.createdFrom(), "Created through", c.createdTo());
                row(metadata, 5, "Setup completed", c.setupCompleted(), "Search", c.search());
                row(metadata, 6, "Distinct users", snapshot.summary().totalUsers());
                row(metadata, 7, "Note", "Users may belong to multiple departments. Group totals are not additive.");
                var sheet = workbook.createSheet("Report");
                if (request.kind() == UserReportExportRequest.Kind.DETAIL) {
                    row(sheet, 0, "User code", "First name", "Last name", "Email", "Status", "Departments", "Active roles", "Created at (local)", "Setup completed at (UTC)");
                    int index = 1;
                    for (var u : snapshot.rows()) row(sheet, index++, u.traineeCode(), u.firstName(), u.lastName(), u.email(),
                            u.status(), String.join("; ", u.departments()), String.join("; ", u.roles()), u.createdAt(), u.accountSetupCompletedAt());
                } else {
                    row(sheet, 0, "Group", "Distinct users"); int index = 1;
                    var groups = request.kind() == UserReportExportRequest.Kind.STATUS ? snapshot.summary().statuses() : snapshot.summary().departments();
                    for (var group : groups) row(sheet, index++, group.label(), group.count());
                }
                sheet.createFreezePane(0, 1);
                for (int col = 0; col < 9; col++) sheet.setColumnWidth(col, 26 * 256);
                try (OutputStream output = Files.newOutputStream(file, StandardOpenOption.CREATE_NEW)) { workbook.write(output); }
                if (Files.size(file) > properties.getMaxFileBytes()) throw new IOException("Report file limit exceeded");
            } finally { workbook.dispose(); }
        } catch (Exception ex) {
            files.delete(key);
            if (ex instanceof IOException io) throw io;
            throw new IOException("Report generation failed", ex);
        }
    }
    private void row(Sheet sheet, int index, Object... values) {
        var row = sheet.createRow(index);
        for (int i = 0; i < values.length; i++) {
            var cell = row.createCell(i);
            if (values[i] instanceof Number n) cell.setCellValue(n.doubleValue());
            // Always a literal string cell, never a user-provided Excel formula.
            else cell.setCellValue(Objects.toString(values[i], ""));
        }
    }
}
