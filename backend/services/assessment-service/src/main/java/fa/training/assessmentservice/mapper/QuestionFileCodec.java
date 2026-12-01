package fa.training.assessmentservice.mapper;



import fa.training.assessmentservice.base.dataio.common.FileFormat;
import fa.training.assessmentservice.base.dataio.exporter.component.ExportColumn;
import fa.training.assessmentservice.base.dataio.exporter.component.ExportSheetConfig;
import fa.training.assessmentservice.base.dataio.exporter.variant.Exporter;
import fa.training.assessmentservice.base.dataio.importer.parser.ParserFactory;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import fa.training.assessmentservice.dto.QuestionDtos.*;
import fa.training.assessmentservice.dto.CodingQuestionConfigDTO;
import fa.training.assessmentservice.dto.QuestionDTO;
import fa.training.assessmentservice.dto.QuestionOptionDTO;
import fa.training.assessmentservice.enums.QuestionEnums.*;
import fa.training.assessmentservice.exception.*;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;
import java.io.*;
import java.math.BigDecimal;
import java.util.*;

@Component
public class QuestionFileCodec {
    private BusinessValidationException invalid(String message) {
        return new BusinessValidationException(Map.of("file", List.of(message)));
    }
    public static final List<String> HEADERS = List.of("type", "quizType", "difficulty", "content", "explanation", "answer",
        "points", "estimatedDurationSeconds", "minWords", "maxWords", "rubricId", "options", "codingConfig");
    private static final int MAX_ROWS = 500;
    private final JsonMapper json = JsonMapper.builder().build();
    private final ParserFactory parserFactory;
    private final Map<FileFormat, Exporter> exporters;

    public QuestionFileCodec(ParserFactory parserFactory, List<Exporter> exporters) {
        this.parserFactory = parserFactory;
        this.exporters = exporters.stream().collect(java.util.stream.Collectors.toMap(Exporter::format, e -> e));
    }

    public String json(Object value) { return json.writeValueAsString(value); }
    public QuestionDTO request(String value) { return json.readValue(value, QuestionDTO.class); }
    public List<FieldError> errors(String value) { return json.readValue(value, new TypeReference<List<FieldError>>() {}); }
    public Map<String, String> source(String value) { return json.readValue(value, new TypeReference<LinkedHashMap<String, String>>() {}); }
    public QuestionDTO decode(Map<String, String> row, UUID bankId, Long expected) {
        var dto = new QuestionDTO();
        dto.setBankId(bankId);
        dto.setType(enumeration(row.get("type"), QuestionType.class));
        dto.setQuizType(enumeration(row.get("quizType"), QuizType.class));
        dto.setDifficulty(enumeration(row.get("difficulty"), Difficulty.class));
        dto.setContent(row.get("content"));
        dto.setExplanation(blank(row.get("explanation")));
        dto.setAnswer(blank(row.get("answer")));
        dto.setPoints(decimal(row.get("points")));
        dto.setEstimatedDurationSeconds(integer(row.get("estimatedDurationSeconds")));
        dto.setMinWords(integer(row.get("minWords")));
        dto.setMaxWords(integer(row.get("maxWords")));
        dto.setRubricId(uuid(row.get("rubricId")));
        dto.setOptions(options(row.get("options")));
        dto.setCodingConfig(codingConfig(row.get("codingConfig")));
        dto.setExpectedLockVersion(expected);
        return dto;
    }
    private CodingQuestionConfigDTO codingConfig(String value) {
        return value == null || value.isBlank() ? null : json.readValue(value, CodingQuestionConfigDTO.class);
    }
    private List<QuestionOptionDTO> options(String value) {
        return value == null || value.isBlank() ? List.of() : json.readValue(value, new TypeReference<List<QuestionOptionDTO>>() {});
    }
    public List<Map<String, String>> read(String filename, byte[] bytes) {
        try {
            validateWorkbook(filename, bytes);
            var parser = parserFactory.getParser(filename);
            List<Map<String, String>> result = parser.parse(new ByteArrayInputStream(bytes));
            if (result.isEmpty()) throw invalid("Import file has no question rows");
            if (result.size() > MAX_ROWS) throw invalid("Maximum import size is 500 question rows");
            result = result.stream().<Map<String, String>>map(row -> {
                Map<String, String> normalized = new LinkedHashMap<>();
                row.forEach((key, value) -> normalized.put(key.replace("\uFEFF", ""), value));
                return normalized;
            }).toList();
            var headers = result.getFirst().keySet();
            var expectedHeaders = new HashSet<>(HEADERS);
            var legacyHeaders = new HashSet<>(expectedHeaders);
            legacyHeaders.remove("codingConfig");
            var reportHeaders = new HashSet<>(HEADERS);
            reportHeaders.addAll(List.of("rowNumber", "fieldErrors"));
            var actualHeaders = new HashSet<>(headers);
            if (!expectedHeaders.equals(actualHeaders) && !legacyHeaders.equals(actualHeaders)
                    && !reportHeaders.equals(actualHeaders))
                throw invalid("Headers must match the question import template exactly");
            if (result.stream().anyMatch(row -> !row.keySet().equals(headers)))
                throw invalid("Every row must match the template columns");
            return result;
        } catch (BusinessValidationException | BadRequestException ex) { throw ex; }
        catch (Exception ex) { throw invalid("Invalid question file; use the download template"); }
    }

    private void validateWorkbook(String filename, byte[] bytes) throws IOException {
        if (filename == null || !filename.toLowerCase(Locale.ROOT).endsWith(".xlsx")) return;
        try (var workbook = new XSSFWorkbook(new ByteArrayInputStream(bytes))) {
            var sheet = workbook.getSheet("Questions");
            if (sheet == null) throw invalid("Questions sheet is required");
            if (sheet.getLastRowNum() > MAX_ROWS) throw invalid("Maximum import size is 500 question rows");
            for (var row : sheet) for (var cell : row)
                if (cell.getCellType() == CellType.FORMULA) throw invalid("Formula cells are not allowed in import files");
        }
    }
    public Map<String, String> encode(QuestionDTO q) {
        var row = new LinkedHashMap<String, String>();
        row.put("type", q.getType().name());
        row.put("quizType", q.getQuizType() == null ? "" : q.getQuizType().name());
        row.put("difficulty", q.getDifficulty().name());
        row.put("content", q.getContent());
        row.put("explanation", q.getExplanation());
        row.put("answer", q.getAnswer());
        row.put("points", q.getPoints().toPlainString());
        row.put("estimatedDurationSeconds", string(q.getEstimatedDurationSeconds()));
        row.put("minWords", string(q.getMinWords()));
        row.put("maxWords", string(q.getMaxWords()));
        row.put("rubricId", string(q.getRubricId()));
        row.put("options", json(q.getOptions().stream().map(o -> Map.of("content", o.getContent(), "isCorrect", o.getIsCorrect())).toList()));
        row.put("codingConfig", q.getCodingConfig() == null ? "" : json(q.getCodingConfig()));
        return row;
    }
    public byte[] write(List<Map<String, String>> rows, boolean csv, boolean errorReport) {
        var headers = new ArrayList<>(HEADERS);
        if (errorReport) headers.addAll(List.of("rowNumber", "fieldErrors"));
        try (var output = new ByteArrayOutputStream()) {
            var columns = headers.stream().map(header -> new ExportColumn<Map<String, String>>(header,
                    row -> csv ? safeCsv(row.get(header)) : row.get(header))).toList();
            exporters.get(csv ? FileFormat.CSV : FileFormat.EXCEL)
                    .export(rows, new ExportSheetConfig<>("Questions", columns), output);
            return output.toByteArray();
        } catch (IOException ex) { throw new IllegalStateException("Cannot generate question file"); }
    }
    public byte[] template() {
        var example = new LinkedHashMap<String, String>();
        HEADERS.forEach(h -> example.put(h, ""));
        example.put("type", "QUIZ");
        example.put("quizType", "MULTIPLE_CHOICE");
        example.put("difficulty", "EASY");
        example.put("content", "Which of these are Java primitive types?");
        example.put("points", "1.00");
        example.put("options", json(List.of(Map.of("content", "int", "isCorrect", true), Map.of("content", "boolean", "isCorrect", true), Map.of("content", "String", "isCorrect", false))));
        return write(List.of(example), false, false);
    }
    public byte[] codingTemplate() {
        var example = new LinkedHashMap<String, String>();
        HEADERS.forEach(h -> example.put(h, ""));
        example.put("type", "CODING");
        example.put("difficulty", "EASY");
        example.put("content", "# Two Sum\n\nGiven an array of integers, return the indices of two numbers that add up to the target.");
        example.put("points", "1.00");
        example.put("estimatedDurationSeconds", "900");
        example.put("codingConfig", json(Map.of(
                "inputDescription", "The first line contains n and target. The second line contains n integers.",
                "outputDescription", "Print the two zero-based indices.",
                "constraints", "2 <= n <= 100000",
                "timeLimitMs", 2000,
                "memoryLimitMb", 256,
                "networkAccessAllowed", false,
                "fileSystemAccessAllowed", false,
                "processLimit", 1,
                "languages", List.of(Map.of("language", "JAVA", "starterCode", "")),
                "testCases", List.of(
                        Map.of("visibility", "SAMPLE", "input", "4 9\n2 7 11 15", "expectedOutput", "0 1", "points", 0, "orderIndex", 0),
                        Map.of("visibility", "HIDDEN", "input", "3 6\n1 2 4", "expectedOutput", "1 2", "points", 1, "orderIndex", 1)
                )
        )));
        return write(List.of(example), false, false);
    }
    private String safeCsv(String value) {
        String v = Objects.toString(value, "");
        String trimmed = v.stripLeading();
        if (!trimmed.isEmpty() && ("=+-@".indexOf(trimmed.charAt(0)) >= 0 || v.startsWith("\t") || v.startsWith("\r")))
            return "'" + v;
        return "\"" + v.replace("\"", "\"\"") + "\"";
    }
    private static String string(Object value) { return value == null ? "" : value.toString(); }
    private static String blank(String value) { return value == null || value.isBlank() ? null : value; }
    private static UUID uuid(String value) { return blank(value) == null ? null : UUID.fromString(value); }
    private static Integer integer(String value) { return blank(value) == null ? null : new BigDecimal(value).intValueExact(); }
    private static BigDecimal decimal(String value) { return blank(value) == null ? null : new BigDecimal(value); }
    private static <E extends Enum<E>> E enumeration(String value, Class<E> type) {
        return blank(value) == null ? null : Enum.valueOf(type, value.strip().toUpperCase(Locale.ROOT));
    }
}
