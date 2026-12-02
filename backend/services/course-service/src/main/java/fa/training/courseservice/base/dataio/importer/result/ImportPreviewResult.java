package fa.training.courseservice.base.dataio.importer.result;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.experimental.FieldDefaults;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Dry-run result of an import: every row with its values and the problems found, nothing saved. */
@Data
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ImportPreviewResult {

    List<String> columns = new ArrayList<>();
    int totalRows;
    int validCount;
    int invalidCount;
    List<Row> rows = new ArrayList<>();

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @FieldDefaults(level = AccessLevel.PRIVATE)
    public static class Row {
        int rowNumber;
        Map<String, String> values;
        boolean valid;
        List<String> errors;
    }
}
