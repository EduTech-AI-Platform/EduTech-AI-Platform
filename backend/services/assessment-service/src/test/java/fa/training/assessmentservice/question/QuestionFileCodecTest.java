package fa.training.assessmentservice.question;

import static fa.training.assessmentservice.question.QuestionFixtures.*;

import fa.training.assessmentservice.dto.*;

import fa.training.assessmentservice.exception.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import fa.training.assessmentservice.mapper.QuestionFileCodec;
import fa.training.assessmentservice.base.dataio.importer.parser.*;
import fa.training.assessmentservice.base.dataio.exporter.variant.*;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;

class QuestionFileCodecTest {
    private final QuestionFileCodec codec = new QuestionFileCodec(
            new ParserFactory(List.of(new CsvParser(), new ExcelParser())),
            List.of(new CsvExporter(), new ExcelExporter()));
    @Test void templateRoundTripsNestedOptionsAndUnicode() {
        var rows = codec.read("questions.xlsx", codec.template());
        assertEquals(1, rows.size());
        var request = codec.decode(rows.getFirst(), UUID.randomUUID(), null);
        assertEquals(3, request.getOptions().size());
        assertEquals(2, request.getOptions().stream().filter(o -> Boolean.TRUE.equals(o.getIsCorrect())).count());
    }
    @Test void errorReportCanBeCorrectedAndUploadedWithoutRemovingErrorColumns() {
        var row = new LinkedHashMap<>(codec.read("questions.xlsx", codec.template()).getFirst());
        row.put("rowNumber", "2");
        row.put("fieldErrors", "[]");
        var bytes = codec.write(List.of(row), false, true);
        assertFalse(codec.read("Error_Report.xlsx", bytes).getFirst().containsKey("code"));
    }
    @Test void csvEscapesSpreadsheetFormulaInjectionAndKeepsUnicode() {
        var row = new LinkedHashMap<>(codec.read("questions.xlsx", codec.template()).getFirst());
        row.put("content", "=HYPERLINK(\"bad\")");
        row.put("explanation", "Sắp xếp dữ liệu");
        var bytes = codec.write(List.of(row), true, false);
        var read = codec.read("questions.csv", bytes).getFirst();
        assertEquals("'=HYPERLINK(\"bad\")", read.get("content"));
        assertEquals("Sắp xếp dữ liệu", read.get("explanation"));
    }
    @Test void rejectsWrongTemplateAndUnsupportedArchive() {
        assertThrows(BusinessValidationException.class, () -> codec.read("questions.csv", "wrong\nvalue".getBytes()));
        assertThrows(BusinessValidationException.class, () -> codec.read("questions.zip", new byte[] {1}));
    }
}

