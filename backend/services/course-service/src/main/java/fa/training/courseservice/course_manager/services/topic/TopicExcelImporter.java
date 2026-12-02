package fa.training.courseservice.course_manager.services.topic;

import fa.training.courseservice.exception.BadRequestException;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.DateUtil;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.usermodel.WorkbookFactory;
import org.apache.poi.ss.util.CellRangeAddress;

import java.io.InputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Service to parse multi-sheet FAMS Topic Syllabus Excel files (.xlsx)
 * matching the official template specification (Java-201 standard):
 * - Sheet 1: Syllabus (Course Info, Technical Group, Audience, Objectives, Materials, Assessment Scheme, Principles)
 * - Sheet 2: ScheduleDetail (Hierarchical schedule with merged chapters/sessions, duration, formats) - with fallback to 'Training Schedule'
 * - Sheet 3: Author and Rec of Changes (Authorship and Version Changes) - with fallback to 'Version Management'
 */
@Slf4j
public class TopicExcelImporter {

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final Pattern NUMBER_PATTERN = Pattern.compile("(\\d+(\\.\\d+)?)");

    private static final List<String> FIXED_DELIVERY_TYPES = List.of(
            "Concept/Lecture",
            "Assignment/Lab",
            "Guides/Review",
            "Seminar/Workshop",
            "Class Meeting",
            "Test/Quiz",
            "Exam"
    );

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @FieldDefaults(level = AccessLevel.PRIVATE)
    public static class ParsedTopicSyllabus {
        String code;
        String version;
        String name;
        String technicalGroupName;

        String trainingAudience;
        String courseObjectives;
        String topicOutline;
        String textbook;
        String referenceMaterials;
        String technicalRequirements;

        BigDecimal passingScore;
        String passCriteriaNote;
        Integer maxRetakeCount;
        BigDecimal retakeScoreCap;

        String traineePrinciples;
        String trainerPrinciples;
        String trainingPrinciples;
        String markingPrinciples;
        String waiverCriteria;
        String otherPrinciples;

        @Builder.Default
        List<ParsedAssessmentItem> assessments = new ArrayList<>();

        @Builder.Default
        List<ParsedChapter> chapters = new ArrayList<>();

        @Builder.Default
        List<String> warnings = new ArrayList<>();
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @FieldDefaults(level = AccessLevel.PRIVATE)
    public static class ParsedAssessmentItem {
        Integer orderNo;
        String assessmentTypeName;
        Integer quantity;
        BigDecimal weightPercent;
        String note;
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @FieldDefaults(level = AccessLevel.PRIVATE)
    public static class ParsedChapter {
        Integer orderNo;
        String name;
        @Builder.Default
        List<ParsedSession> sessions = new ArrayList<>();
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @FieldDefaults(level = AccessLevel.PRIVATE)
    public static class ParsedSession {
        Integer sessionNo;
        Integer orderNo;
        String content;
        String note;
        @Builder.Default
        List<ParsedActivity> activities = new ArrayList<>();
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @FieldDefaults(level = AccessLevel.PRIVATE)
    public static class ParsedActivity {
        Integer orderNo;
        String content;
        String learningObjectives;
        String deliveryTypeName;
        Integer durationMinutes;
        String trainingFormatName;
        String materialsNote;
    }

    public static ParsedTopicSyllabus parse(InputStream inputStream) {
        try (Workbook workbook = WorkbookFactory.create(inputStream)) {
            Sheet syllabusSheet = findSheet(workbook, "Syllabus");
            if (syllabusSheet == null) {
                throw new BadRequestException("Invalid Excel template: Sheet 'Syllabus' is missing.");
            }

            // Priority: ScheduleDetail, fallback: Training Schedule
            Sheet scheduleSheet = findSheet(workbook, "ScheduleDetail");
            if (scheduleSheet == null) {
                scheduleSheet = findSheet(workbook, "Training Schedule");
            }
            if (scheduleSheet == null) {
                throw new BadRequestException("Invalid Excel template: Sheet 'ScheduleDetail' (or 'Training Schedule') is missing.");
            }

            ParsedTopicSyllabus result = new ParsedTopicSyllabus();

            // 1. Parse Syllabus Sheet
            parseSyllabusSheet(syllabusSheet, result);

            // 2. Parse Schedule Sheet
            parseScheduleSheet(scheduleSheet, result);

            // Validate mandatory fields
            if (result.getCode() == null || result.getCode().isBlank()) {
                throw new BadRequestException("Topic code could not be found in the Excel file.");
            }
            if (result.getVersion() == null || result.getVersion().isBlank()) {
                result.setVersion("1.0");
            }
            if (result.getName() == null || result.getName().isBlank()) {
                result.setName(result.getCode());
            }

            return result;
        } catch (BadRequestException e) {
            throw e;
        } catch (Exception e) {
            log.error("Failed to parse topic syllabus Excel file", e);
            throw new BadRequestException("Could not parse Topic Excel file: " + e.getMessage());
        }
    }

    private static Sheet findSheet(Workbook workbook, String targetName) {
        for (int i = 0; i < workbook.getNumberOfSheets(); i++) {
            String name = workbook.getSheetName(i);
            if (name != null && name.trim().equalsIgnoreCase(targetName.trim())) {
                return workbook.getSheetAt(i);
            }
        }
        return null;
    }

    // =========================================================================
    // PARSE SHEET 1: SYLLABUS
    // =========================================================================
    private static void parseSyllabusSheet(Sheet sheet, ParsedTopicSyllabus target) {
        // Row 0: check title (e.g. "Java SE Advanced Programming Syllabus")
        Row r0 = sheet.getRow(0);
        if (r0 != null) {
            String title = getCleanString(r0.getCell(0));
            if (title != null && !title.isBlank()) {
                if (title.toUpperCase().endsWith(" SYLLABUS")) {
                    target.setName(title.substring(0, title.length() - " SYLLABUS".length()).trim());
                } else {
                    target.setName(title.trim());
                }
            }
        }

        // Check fallback box in header (cols 6-7)
        for (int r = 0; r <= 5; r++) {
            Row row = sheet.getRow(r);
            if (row == null) continue;
            String c6 = getCleanString(row.getCell(6));
            String c7 = getCleanString(row.getCell(7));
            if ("Document Code".equalsIgnoreCase(c6) && c7 != null) {
                target.setCode(c7);
            } else if ("Version".equalsIgnoreCase(c6) && c7 != null) {
                target.setVersion(c7);
            }
        }

        int lastRow = sheet.getLastRowNum();
        for (int r = 0; r <= lastRow; r++) {
            Row row = sheet.getRow(r);
            if (row == null) continue;

            String col0 = getCleanString(row.getCell(0));
            String col1 = getMergedCellValue(sheet, row, 1);
            String col2 = getMergedCellValue(sheet, row, 2);
            String col3 = getMergedCellValue(sheet, row, 3);
            String col4 = getMergedCellValue(sheet, row, 4);
            String col5 = getMergedCellValue(sheet, row, 5);

            // Item 1: Technical Group
            if ("Technical Group".equalsIgnoreCase(col1) && col2 != null && !col2.isBlank()) {
                target.setTechnicalGroupName(col2.trim());
            }

            // Item 2: Topic Name
            if ("Topic Name".equalsIgnoreCase(col1) && col2 != null && !col2.isBlank()) {
                target.setName(col2.trim());
            } else if ("Course Name".equalsIgnoreCase(col1) && col2 != null) {
                if (col2.contains(" - ")) {
                    String[] parts = col2.split(" - ", 2);
                    if (target.getCode() == null || target.getCode().isBlank()) {
                        target.setCode(parts[0].trim());
                    }
                    if (parts.length > 1) {
                        target.setName(parts[1].trim());
                    }
                } else {
                    target.setName(col2.trim());
                }
            }

            // Item 3: Topic Code
            if (("Topic Code".equalsIgnoreCase(col1) || "Course Code".equalsIgnoreCase(col1)) && col2 != null && !col2.isBlank()) {
                target.setCode(col2.trim());
            }

            // Item 4: Version
            if ("Version".equalsIgnoreCase(col1) && col2 != null && !col2.isBlank()) {
                target.setVersion(col2.trim());
            }

            // Item 5: Training Audience
            if ("Training Audience".equalsIgnoreCase(col1) && col2 != null && !col2.isBlank()) {
                target.setTrainingAudience(col2.trim());
            } else if (col0 != null && col0.contains("4. Training Audience")) {
                Row next = sheet.getRow(r + 1);
                if (next != null) {
                    target.setTrainingAudience(getCleanString(next.getCell(1)));
                }
            }

            // Item 6: Course Objectives
            if ("Course Objectives".equalsIgnoreCase(col1) && col2 != null && !col2.isBlank()) {
                target.setCourseObjectives(col2.trim());
            } else if (col0 != null && col0.contains("5. Course Objectives")) {
                Row next = sheet.getRow(r + 1);
                if (next != null) {
                    target.setCourseObjectives(getCleanString(next.getCell(1)));
                }
            }

            // Item 7: Topic Outline
            if ("Topic Outline".equalsIgnoreCase(col1) && col2 != null && !col2.isBlank()) {
                target.setTopicOutline(col2.trim());
            } else if (col0 != null && col0.contains("6. Topic Outline")) {
                Row next = sheet.getRow(r + 1);
                if (next != null) {
                    target.setTopicOutline(getCleanString(next.getCell(1)));
                }
            }

            // Item 9: Training Materials & Environments
            if ("Text book".equalsIgnoreCase(col2) || "Textbook".equalsIgnoreCase(col1)) {
                target.setTextbook(col3 != null ? col3 : col2);
            } else if ("References".equalsIgnoreCase(col2) || "Reference Materials".equalsIgnoreCase(col1)) {
                target.setReferenceMaterials(col3 != null ? col3 : col2);
            } else if ("Technical requirements".equalsIgnoreCase(col2) || "Technical Requirements".equalsIgnoreCase(col1)) {
                target.setTechnicalRequirements(col3 != null ? col3 : col2);
            }

            // Item 10: Assessment Scheme
            if ("Assessment Scheme".equalsIgnoreCase(col1)) {
                if ("Pass Criteria".equalsIgnoreCase(col2)) {
                    if (col3 != null) target.setPassingScore(parseDecimal(col3));
                    if (col4 != null) target.setPassCriteriaNote(col4);
                } else if (col2 != null && !col2.isBlank() && !"Total Weight".equalsIgnoreCase(col2) && !"No.".equalsIgnoreCase(col2)) {
                    Integer qty = parseInteger(col3);
                    if (qty == null || qty < 1) qty = 1;
                    BigDecimal weight = parseDecimal(col4);
                    if (weight == null) weight = BigDecimal.ZERO;
                    String note = col5;

                    target.getAssessments().add(ParsedAssessmentItem.builder()
                            .orderNo(target.getAssessments().size() + 1)
                            .assessmentTypeName(col2)
                            .quantity(qty)
                            .weightPercent(weight)
                            .note(note)
                            .build());
                }
            } else if (col0 != null && col0.contains("9. Assessment Scheme")) {
                r = parseAssessmentScheme(sheet, r + 1, target);
            }

            // Direct pass criteria (if standalone in older template)
            if ("Minimum Passing Score".equalsIgnoreCase(col1) && col2 != null) {
                target.setPassingScore(parseDecimal(col2));
            } else if ("Pass Criteria Note".equalsIgnoreCase(col1)) {
                target.setPassCriteriaNote(col2);
            } else if ("Max Retake Count".equalsIgnoreCase(col1) && col2 != null) {
                target.setMaxRetakeCount(parseInteger(col2));
            }

            // Item 11: Training Delivery Principles
            if ("Training Delivery Principles".equalsIgnoreCase(col1)) {
                if ("Trainees".equalsIgnoreCase(col2)) {
                    target.setTraineePrinciples(col3);
                } else if ("Trainer".equalsIgnoreCase(col2)) {
                    target.setTrainerPrinciples(col3);
                } else if ("Training".equalsIgnoreCase(col2)) {
                    target.setTrainingPrinciples(col3);
                } else if ("Re-Test".equalsIgnoreCase(col2)) {
                    if (col3 != null) target.setMaxRetakeCount(parseInteger(col3));
                } else if ("Marking".equalsIgnoreCase(col2)) {
                    target.setMarkingPrinciples(col3);
                } else if ("Waiver Criteria".equalsIgnoreCase(col2)) {
                    target.setWaiverCriteria(col3);
                } else if ("Others".equalsIgnoreCase(col2)) {
                    target.setOtherPrinciples(col3);
                }
            } else {
                if ("Trainee Principles".equalsIgnoreCase(col1)) target.setTraineePrinciples(col2);
                else if ("Trainer Principles".equalsIgnoreCase(col1)) target.setTrainerPrinciples(col2);
                else if ("Training Principles".equalsIgnoreCase(col1)) target.setTrainingPrinciples(col2);
                else if ("Marking Principles".equalsIgnoreCase(col1)) target.setMarkingPrinciples(col2);
                else if ("Waiver Criteria".equalsIgnoreCase(col1)) target.setWaiverCriteria(col2);
                else if ("Other Principles".equalsIgnoreCase(col1)) target.setOtherPrinciples(col2);
            }
        }
    }

    private static int parseAssessmentScheme(Sheet sheet, int startRow, ParsedTopicSyllabus target) {
        int r = startRow;
        Row headerRow = sheet.getRow(r);
        if (headerRow != null && "No.".equalsIgnoreCase(getCleanString(headerRow.getCell(0)))) {
            r++;
        }

        int itemOrder = 1;
        while (r <= sheet.getLastRowNum()) {
            Row row = sheet.getRow(r);
            if (row == null) {
                r++;
                continue;
            }

            String col1 = getCleanString(row.getCell(1));
            if (col1 == null || col1.isBlank() || "Total Weight".equalsIgnoreCase(col1)) {
                break;
            }

            if (col1.toLowerCase().contains("principles") || col1.toLowerCase().contains("passing score")) {
                break;
            }

            String col0 = getCleanString(row.getCell(0));
            String col2 = getCleanString(row.getCell(2)); // Quantity
            String col3 = getCleanString(row.getCell(3)); // Weight (%)
            String col4 = getCleanString(row.getCell(4)); // Criteria / Note

            Integer orderNo = parseInteger(col0);
            if (orderNo == null) orderNo = itemOrder;

            Integer qty = parseInteger(col2);
            if (qty == null || qty < 1) qty = 1;

            BigDecimal weight = parseDecimal(col3);
            if (weight == null) weight = BigDecimal.ZERO;

            target.getAssessments().add(ParsedAssessmentItem.builder()
                    .orderNo(orderNo)
                    .assessmentTypeName(col1)
                    .quantity(qty)
                    .weightPercent(weight)
                    .note(col4)
                    .build());

            itemOrder++;
            r++;
        }

        return r - 1;
    }

    // =========================================================================
    // PARSE SHEET 2: SCHEDULEDETAIL
    // =========================================================================
    private static void parseScheduleSheet(Sheet sheet, ParsedTopicSyllabus target) {
        int lastRow = sheet.getLastRowNum();
        int dataStartRow = 2;

        // Detect header row (containing "Training Unit" or "Chapter" or "Session")
        for (int r = 0; r <= Math.min(10, lastRow); r++) {
            Row row = sheet.getRow(r);
            if (row != null) {
                String c0 = getCleanString(row.getCell(0));
                String c2 = getCleanString(row.getCell(2));
                if (c0 != null && (c0.contains("Training Unit") || c0.contains("Chapter")) ||
                        (c2 != null && c2.contains("Session"))) {
                    dataStartRow = r + 1;
                    break;
                }
            }
        }

        Map<Integer, ParsedChapter> chapterMap = new LinkedHashMap<>();
        Map<String, ParsedSession> sessionMap = new LinkedHashMap<>();

        int currentChapterOrder = 1;
        String currentChapterName = "Chapter 1";

        int currentSessionNo = 1;
        int activityCounter = 1;

        for (int r = dataStartRow; r <= lastRow; r++) {
            Row row = sheet.getRow(r);
            if (row == null) continue;

            String c0 = getMergedCellValue(sheet, row, 0); // Chapter No
            String c1 = getMergedCellValue(sheet, row, 1); // Chapter Name
            String c2 = getMergedCellValue(sheet, row, 2); // Session No
            String c3 = getCleanString(row.getCell(3));    // Content
            String c4 = getCleanString(row.getCell(4));    // Learning Objectives
            String c5 = getCleanString(row.getCell(5));    // Delivery Type
            String c6 = getCleanString(row.getCell(6));    // Duration (mins)
            String c7 = getCleanString(row.getCell(7));    // Training Format
            String c8 = getCleanString(row.getCell(8));    // Materials / Notes

            // Stop condition: bottom Delivery Type summary table or "Total"
            if (c5 != null && "Total".equalsIgnoreCase(c5)) break;
            if (c5 != null && isFixedDeliveryType(c5) &&
                    (c0 == null || c0.isBlank()) &&
                    (c1 == null || c1.isBlank()) &&
                    (c2 == null || c2.isBlank()) &&
                    (c3 == null || c3.isBlank())) {
                break;
            }

            boolean allEmpty = (c0 == null || c0.isBlank()) &&
                    (c1 == null || c1.isBlank()) &&
                    (c2 == null || c2.isBlank()) &&
                    (c3 == null || c3.isBlank());
            if (allEmpty) continue;

            // Update Chapter
            if (c0 != null && !c0.isBlank()) {
                Integer chOrder = parseInteger(c0);
                if (chOrder != null) currentChapterOrder = chOrder;
            }
            if (c1 != null && !c1.isBlank()) {
                currentChapterName = c1.trim();
            }

            ParsedChapter chapter = chapterMap.get(currentChapterOrder);
            if (chapter == null) {
                chapter = ParsedChapter.builder()
                        .orderNo(currentChapterOrder)
                        .name(currentChapterName)
                        .build();
                chapterMap.put(currentChapterOrder, chapter);
            }
            if (c1 != null && !c1.isBlank()) {
                chapter.setName(currentChapterName);
            }

            // Update Session
            if (c2 != null && !c2.isBlank()) {
                Integer sNo = parseInteger(c2);
                if (sNo != null) currentSessionNo = sNo;
            }

            String sessionKey = currentChapterOrder + "_" + currentSessionNo;
            ParsedSession session = sessionMap.get(sessionKey);
            if (session == null) {
                session = ParsedSession.builder()
                        .sessionNo(currentSessionNo)
                        .orderNo(chapter.getSessions().size() + 1)
                        .content(c3 != null ? c3 : "")
                        .note(c8)
                        .build();
                chapter.getSessions().add(session);
                sessionMap.put(sessionKey, session);
            }

            // Add Activity if row contains activity details (c3 content or c5 delivery type)
            if ((c3 != null && !c3.isBlank()) || (c5 != null && !c5.isBlank())) {
                Integer dur = parseInteger(c6);
                if (dur == null || dur < 0) dur = 0;

                String actContent = c3 != null && !c3.isBlank() ? c3 : ("Activity " + activityCounter);
                String delivType = c5 != null && !c5.isBlank() ? c5 : "Concept/Lecture";
                String trainFmt = c7 != null && !c7.isBlank() ? c7 : "Offline";

                ParsedActivity activity = ParsedActivity.builder()
                        .orderNo(session.getActivities().size() + 1)
                        .content(actContent)
                        .learningObjectives(c4)
                        .deliveryTypeName(delivType)
                        .durationMinutes(dur)
                        .trainingFormatName(trainFmt)
                        .materialsNote(c8)
                        .build();

                session.getActivities().add(activity);
                activityCounter++;
            }
        }

        target.setChapters(new ArrayList<>(chapterMap.values()));
    }

    private static boolean isFixedDeliveryType(String type) {
        if (type == null) return false;
        for (String f : FIXED_DELIVERY_TYPES) {
            if (f.equalsIgnoreCase(type.trim())) return true;
        }
        return false;
    }

    private static String getMergedCellValue(Sheet sheet, Row row, int colIdx) {
        if (row == null) return null;
        Cell cell = row.getCell(colIdx);
        String val = getCleanString(cell);
        if (val != null && !val.isBlank()) return val;

        int rIdx = row.getRowNum();
        for (CellRangeAddress range : sheet.getMergedRegions()) {
            if (range.isInRange(rIdx, colIdx)) {
                Row firstRow = sheet.getRow(range.getFirstRow());
                if (firstRow != null) {
                    Cell firstCell = firstRow.getCell(range.getFirstColumn());
                    return getCleanString(firstCell);
                }
            }
        }
        return null;
    }

    private static String getCleanString(Cell cell) {
        if (cell == null) return null;
        String val = "";
        CellType type = cell.getCellType();
        if (type == CellType.FORMULA) {
            type = cell.getCachedFormulaResultType();
        }

        switch (type) {
            case STRING:
                val = cell.getStringCellValue();
                break;
            case NUMERIC:
                if (DateUtil.isCellDateFormatted(cell)) {
                    val = cell.getLocalDateTimeCellValue().format(DATE_FMT);
                } else {
                    double num = cell.getNumericCellValue();
                    if (num == Math.floor(num)) {
                        val = String.valueOf((long) num);
                    } else {
                        val = String.valueOf(num);
                    }
                }
                break;
            case BOOLEAN:
                val = String.valueOf(cell.getBooleanCellValue());
                break;
            default:
                val = "";
        }

        if (val == null) return null;
        val = val.trim();
        if (val.isEmpty() || "—".equals(val) || "-".equals(val) || "N/A".equalsIgnoreCase(val)) {
            return null;
        }
        return val;
    }

    private static Integer parseInteger(String s) {
        if (s == null || s.isBlank()) return null;
        Matcher m = NUMBER_PATTERN.matcher(s);
        if (m.find()) {
            try {
                return (int) Math.round(Double.parseDouble(m.group(1)));
            } catch (NumberFormatException ignored) {
            }
        }
        return null;
    }

    private static BigDecimal parseDecimal(String s) {
        if (s == null || s.isBlank()) return null;
        Matcher m = NUMBER_PATTERN.matcher(s);
        if (m.find()) {
            try {
                return new BigDecimal(m.group(1)).setScale(2, RoundingMode.HALF_UP);
            } catch (Exception ignored) {
            }
        }
        return null;
    }
}
