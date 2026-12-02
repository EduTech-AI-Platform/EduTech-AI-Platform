package fa.training.courseservice.course_manager.services.topic;

import fa.training.courseservice.course_manager.entites.TechnicalGroup;
import fa.training.courseservice.course_manager.entites.Topic;
import fa.training.courseservice.course_manager.entites.TopicActivity;
import fa.training.courseservice.course_manager.entites.TopicAssessment;
import fa.training.courseservice.course_manager.entites.TopicChapter;
import fa.training.courseservice.course_manager.entites.TopicSession;
import fa.training.courseservice.usermanagement.integration.UserDirectoryClient;
import lombok.extern.slf4j.Slf4j;
import org.apache.poi.ss.usermodel.BorderStyle;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.HorizontalAlignment;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.VerticalAlignment;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.ss.util.RegionUtil;
import org.apache.poi.xssf.usermodel.XSSFColor;
import org.apache.poi.xssf.usermodel.XSSFSheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Service to generate multi-sheet styled FAMS Topic Syllabus Excel files (.xlsx)
 * matching the official template specification (Java-201 standard with full color scheme):
 * - Sheet 1: Syllabus (11 numbered items A..F, yellow & light green highlighted sections, % Time Allocation)
 * - Sheet 2: ScheduleDetail (Hierarchical schedule with yellow chapters, light green headers/sessions, summary table with %)
 * - Sheet 3: Author and Rec of Changes (Authorship and Record of Changes with light green headers)
 */
@Slf4j
public class TopicExcelExporter {

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd");

    private static final String[] FIXED_DELIVERY_TYPES = {
            "Concept/Lecture",
            "Assignment/Lab",
            "Guides/Review",
            "Seminar/Workshop",
            "Class Meeting",
            "Test/Quiz",
            "Exam"
    };

    private static final Map<String, String> DELIVERY_TYPE_DESCRIPTIONS = new LinkedHashMap<>();
    static {
        DELIVERY_TYPE_DESCRIPTIONS.put("Concept/Lecture", "Concepts, theory");
        DELIVERY_TYPE_DESCRIPTIONS.put("Assignment/Lab", "Assignment, Lab");
        DELIVERY_TYPE_DESCRIPTIONS.put("Guides/Review", "Quiz, assignment review\nAssignment guides");
        DELIVERY_TYPE_DESCRIPTIONS.put("Seminar/Workshop", "Seminar, Workshop");
        DELIVERY_TYPE_DESCRIPTIONS.put("Class Meeting", "Daily class meeting");
        DELIVERY_TYPE_DESCRIPTIONS.put("Test/Quiz", "Daily quiz");
        DELIVERY_TYPE_DESCRIPTIONS.put("Exam", "Pre-Test, Final Topic Test");
    }

    public static byte[] exportToExcel(
            Topic topic,
            List<TopicAssessment> assessments,
            List<TopicChapter> chapters,
            Map<Long, List<TopicSession>> sessionsByChapterId,
            Map<Long, List<TopicActivity>> activitiesBySessionId,
            List<TechnicalGroup> technicalGroups,
            UserDirectoryClient.UserSummary creator
    ) {
        try (XSSFWorkbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            StylesHolder styles = new StylesHolder(workbook);

            // 1. Build Sheet 1: Syllabus
            buildSyllabusSheet(workbook, styles, topic, assessments, chapters, sessionsByChapterId, activitiesBySessionId, technicalGroups);

            // 2. Build Sheet 2: ScheduleDetail
            buildScheduleSheet(workbook, styles, topic, chapters, sessionsByChapterId, activitiesBySessionId);

            // 3. Build Sheet 3: Author and Rec of Changes
            buildVersionManagementSheet(workbook, styles, topic, creator);

            workbook.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            log.error("Failed to export Topic Syllabus to Excel", e);
            throw new RuntimeException("Error exporting Topic Syllabus: " + e.getMessage(), e);
        }
    }

    // =========================================================================
    // SHEET 1: SYLLABUS
    // =========================================================================
    private static void buildSyllabusSheet(
            XSSFWorkbook wb,
            StylesHolder styles,
            Topic topic,
            List<TopicAssessment> assessments,
            List<TopicChapter> chapters,
            Map<Long, List<TopicSession>> sessionsByChapterId,
            Map<Long, List<TopicActivity>> activitiesBySessionId,
            List<TechnicalGroup> technicalGroups
    ) {
        XSSFSheet sheet = wb.createSheet("Syllabus");
        sheet.setDisplayGridlines(true);

        // Column widths matching reference
        sheet.setColumnWidth(0, 5 * 256);   // A: Item No (1..11)
        sheet.setColumnWidth(1, 28 * 256);  // B: Item Name
        sheet.setColumnWidth(2, 45 * 256);  // C: Content / Type / Name
        sheet.setColumnWidth(3, 18 * 256);  // D: Proportion (%) / Quantity / Score / Code
        sheet.setColumnWidth(4, 30 * 256);  // E: Description / Weight / Note
        sheet.setColumnWidth(5, 22 * 256);  // F: Sessions count / Assessment note

        int totalSessions = 0;
        if (sessionsByChapterId != null) {
            for (List<TopicSession> list : sessionsByChapterId.values()) {
                if (list != null) totalSessions += list.size();
            }
        }

        // Calculate duration per delivery type
        Map<String, Integer> minsByType = new LinkedHashMap<>();
        int totalMins = 0;
        if (activitiesBySessionId != null) {
            for (List<TopicActivity> list : activitiesBySessionId.values()) {
                if (list == null) continue;
                for (TopicActivity a : list) {
                    String dt = a.getDeliveryType() != null && a.getDeliveryType().getName() != null
                            ? a.getDeliveryType().getName()
                            : "Other";
                    int dur = a.getDurationMinutes() != null ? a.getDurationMinutes() : 0;
                    minsByType.put(dt, minsByType.getOrDefault(dt, 0) + dur);
                    totalMins += dur;
                }
            }
        }

        int r = 0;

        // Row 0: Title e.g. "Java SE Advanced Programming Syllabus" (Bold Italic on Light Green)
        Row titleRow = sheet.createRow(r++);
        titleRow.setHeightInPoints(26f);
        Cell titleCell = titleRow.createCell(0);
        String syllabusTitle = (topic.getName() != null ? topic.getName() : "Topic") + " Syllabus";
        titleCell.setCellValue(syllabusTitle);
        titleCell.setCellStyle(styles.lightGreenTitleStyle);
        fillEmptyCells(titleRow, 1, 5, styles.lightGreenTitleStyle);
        mergeAndBorder(styles, sheet, 0, 0, 0, 5);

        // 1. Technical Group (Col A, B Light Green; Col C..F Yellow)
        Row r1 = sheet.createRow(r++);
        int r1Num = r - 1;
        r1.setHeightInPoints(20f);
        setNumberCell(r1, 0, 1, styles.lightGreenBoldCenterBordered);
        setTextCell(r1, 1, "Technical Group", styles.lightGreenBoldBordered);
        String tgName = topic.getTechnicalGroup() != null ? topic.getTechnicalGroup().getName() : "";
        setTextCell(r1, 2, tgName, styles.yellowPlainBordered);
        fillEmptyCells(r1, 3, 5, styles.yellowPlainBordered);
        mergeAndBorder(styles, sheet, r1Num, r1Num, 2, 5);

        // 2. Topic Name (Col A, B Light Green; Col C..F Yellow Italic)
        Row r2 = sheet.createRow(r++);
        int r2Num = r - 1;
        r2.setHeightInPoints(20f);
        setNumberCell(r2, 0, 2, styles.lightGreenBoldCenterBordered);
        setTextCell(r2, 1, "Topic Name", styles.lightGreenBoldBordered);
        setTextCell(r2, 2, topic.getName() != null ? topic.getName() : "", styles.yellowItalicBordered);
        fillEmptyCells(r2, 3, 5, styles.yellowItalicBordered);
        mergeAndBorder(styles, sheet, r2Num, r2Num, 2, 5);

        // 3. Topic Code (Col A, B Light Green; Col C..F White)
        Row r3 = sheet.createRow(r++);
        int r3Num = r - 1;
        r3.setHeightInPoints(20f);
        setNumberCell(r3, 0, 3, styles.lightGreenBoldCenterBordered);
        setTextCell(r3, 1, "Topic Code", styles.lightGreenBoldBordered);
        setTextCell(r3, 2, topic.getCode() != null ? topic.getCode() : "", styles.plainBordered);
        fillEmptyCells(r3, 3, 5, styles.plainBordered);
        mergeAndBorder(styles, sheet, r3Num, r3Num, 2, 5);

        // 4. Version (Col A, B Light Green; Col C..F White)
        Row r4 = sheet.createRow(r++);
        int r4Num = r - 1;
        r4.setHeightInPoints(20f);
        setNumberCell(r4, 0, 4, styles.lightGreenBoldCenterBordered);
        setTextCell(r4, 1, "Version", styles.lightGreenBoldBordered);
        setTextCell(r4, 2, topic.getVersion() != null ? topic.getVersion() : "1.0", styles.plainBordered);
        fillEmptyCells(r4, 3, 5, styles.plainBordered);
        mergeAndBorder(styles, sheet, r4Num, r4Num, 2, 5);

        // 5. Training Audience (Col A, B Light Green; Col C..F White)
        Row r5 = sheet.createRow(r++);
        int r5Num = r - 1;
        r5.setHeightInPoints(28f);
        setNumberCell(r5, 0, 5, styles.lightGreenBoldCenterBordered);
        setTextCell(r5, 1, "Training Audience", styles.lightGreenBoldBordered);
        setTextCell(r5, 2, topic.getTrainingAudience() != null ? topic.getTrainingAudience() : "", styles.wrapBordered);
        fillEmptyCells(r5, 3, 5, styles.wrapBordered);
        mergeAndBorder(styles, sheet, r5Num, r5Num, 2, 5);

        // 6. Course Objectives (Multiple rows: description + output standards table)
        int objStartRow = r;
        Row r6 = sheet.createRow(r++);
        r6.setHeightInPoints(40f);
        setNumberCell(r6, 0, 6, styles.lightGreenBoldCenterBordered);
        setTextCell(r6, 1, "Course Objectives", styles.lightGreenBoldBordered);
        setTextCell(r6, 2, topic.getCourseObjectives() != null ? topic.getCourseObjectives() : "", styles.wrapBordered);
        fillEmptyCells(r6, 3, 5, styles.wrapBordered);
        mergeAndBorder(styles, sheet, objStartRow, objStartRow, 2, 5);

        // Sub-header for Output standards (Cols C..E Light Green)
        Row loHeaderRow = sheet.createRow(r++);
        int loHeaderRowNum = r - 1;
        loHeaderRow.setHeightInPoints(20f);
        setTextCell(loHeaderRow, 0, "", styles.lightGreenBoldCenterBordered);
        setTextCell(loHeaderRow, 1, "", styles.lightGreenBoldBordered);
        setTextCell(loHeaderRow, 2, "Name", styles.lightGreenHeaderStyle);
        setTextCell(loHeaderRow, 3, "Code", styles.lightGreenHeaderStyle);
        setTextCell(loHeaderRow, 4, "Description", styles.lightGreenHeaderStyle);
        setTextCell(loHeaderRow, 5, "", styles.lightGreenHeaderStyle);
        mergeAndBorder(styles, sheet, loHeaderRowNum, loHeaderRowNum, 4, 5);

        List<TopicChapter> chapList = chapters != null ? chapters : Collections.emptyList();
        int maxLoRows = Math.max(7, chapList.size());
        for (int i = 0; i < maxLoRows; i++) {
            Row loRow = sheet.createRow(r++);
            int loRowNum = r - 1;
            loRow.setHeightInPoints(18f);
            setTextCell(loRow, 0, "", styles.lightGreenBoldCenterBordered);
            setTextCell(loRow, 1, "", styles.lightGreenBoldBordered);
            String chapName = i < chapList.size() ? chapList.get(i).getName() : "";
            // Chapters highlighted in YELLOW matching Hình 2
            setTextCell(loRow, 2, chapName, styles.yellowPlainBordered);
            setTextCell(loRow, 3, "", styles.yellowPlainBordered);
            setTextCell(loRow, 4, "", styles.yellowPlainBordered);
            setTextCell(loRow, 5, "", styles.yellowPlainBordered);
            mergeAndBorder(styles, sheet, loRowNum, loRowNum, 4, 5);
        }

        Row loDetailRow = sheet.createRow(r++);
        int loDetailRowNum = r - 1;
        loDetailRow.setHeightInPoints(30f);
        setTextCell(loDetailRow, 0, "", styles.lightGreenBoldCenterBordered);
        setTextCell(loDetailRow, 1, "", styles.lightGreenBoldBordered);
        setTextCell(loDetailRow, 2, "In details, after completing the course, trainees will:\nOutcome code LO Code Detail", styles.wrapBordered);
        fillEmptyCells(loDetailRow, 3, 5, styles.wrapBordered);
        mergeAndBorder(styles, sheet, loDetailRowNum, loDetailRowNum, 2, 5);

        int objEndRow = r - 1;
        mergeAndBorder(styles, sheet, objStartRow, objEndRow, 0, 0);
        mergeAndBorder(styles, sheet, objStartRow, objEndRow, 1, 1);

        // 7. Topic Outline
        Row r7 = sheet.createRow(r++);
        int r7Num = r - 1;
        r7.setHeightInPoints(40f);
        setNumberCell(r7, 0, 7, styles.lightGreenBoldCenterBordered);
        setTextCell(r7, 1, "Topic Outline", styles.lightGreenBoldBordered);
        String outlineText = topic.getTopicOutline();
        if ((outlineText == null || outlineText.isBlank()) && !chapList.isEmpty()) {
            StringBuilder sb = new StringBuilder();
            for (TopicChapter c : chapList) {
                if (!sb.isEmpty()) sb.append("\n");
                sb.append("- ").append(c.getName());
            }
            outlineText = sb.toString();
        }
        setTextCell(r7, 2, outlineText != null ? outlineText : "", styles.wrapBordered);
        fillEmptyCells(r7, 3, 5, styles.wrapBordered);
        mergeAndBorder(styles, sheet, r7Num, r7Num, 2, 5);

        // 8. Time Allocation (Col A, B, C, D Light Green; Col D formatted as %; Col F Sessions White)
        int allocStartRow = r;
        for (int i = 0; i < FIXED_DELIVERY_TYPES.length; i++) {
            String dt = FIXED_DELIVERY_TYPES[i];
            Row row = sheet.createRow(r++);
            row.setHeightInPoints(20f);

            setTextCell(row, 0, i == 0 ? "8" : "", styles.lightGreenBoldCenterBordered);
            setTextCell(row, 1, i == 0 ? "Time Allocation" : "", styles.lightGreenBoldBordered);
            setTextCell(row, 2, dt, styles.lightGreenPlainBordered);

            int dur = minsByType.getOrDefault(dt, 0);
            double ratio = totalMins > 0 ? ((double) dur / totalMins) : 0.0;
            // Proportion formatted as % (e.g. 23.1%, 15.4%, 46.2%, 0.0%) with Light Green background
            setDoubleCell(row, 3, ratio, styles.lightGreenPercentBordered);

            String desc = DELIVERY_TYPE_DESCRIPTIONS.getOrDefault(dt, "");
            setTextCell(row, 4, desc, styles.wrapBordered);

            // Sessions cell on column 5 (White matching Hình 2)
            setTextCell(row, 5, i == 0 ? ("\n" + totalSessions + " Sessions") : "", styles.boldCenterBordered);
        }
        int allocEndRow = r - 1;
        mergeAndBorder(styles, sheet, allocStartRow, allocEndRow, 0, 0);
        mergeAndBorder(styles, sheet, allocStartRow, allocEndRow, 1, 1);
        mergeAndBorder(styles, sheet, allocStartRow, allocEndRow, 5, 5);

        // 9. Training Materials & Environments (Col A, B, C Light Green; Text book & References Yellow)
        int matStartRow = r;
        String[][] matItems = {
                {"Text book", topic.getTextbook()},
                {"References", topic.getReferenceMaterials()},
                {"Technical requirements", topic.getTechnicalRequirements()}
        };
        for (int i = 0; i < matItems.length; i++) {
            Row row = sheet.createRow(r++);
            int matRowNum = r - 1;
            row.setHeightInPoints(20f);
            setTextCell(row, 0, i == 0 ? "9" : "", styles.lightGreenBoldCenterBordered);
            setTextCell(row, 1, i == 0 ? "Training Materials & Environments" : "", styles.lightGreenBoldBordered);
            setTextCell(row, 2, matItems[i][0], styles.lightGreenPlainBordered);
            String val = matItems[i][1] != null && !matItems[i][1].isBlank() ? matItems[i][1] : "N/A";
            CellStyle valStyle = (i == 2) ? styles.plainBordered : styles.yellowPlainBordered;
            setTextCell(row, 3, val, valStyle);
            fillEmptyCells(row, 4, 5, valStyle);
            mergeAndBorder(styles, sheet, matRowNum, matRowNum, 3, 5);
        }
        int matEndRow = r - 1;
        mergeAndBorder(styles, sheet, matStartRow, matEndRow, 0, 0);
        mergeAndBorder(styles, sheet, matStartRow, matEndRow, 1, 1);

        // 10. Assessment Scheme (Col A, B, C Light Green; Assessment rows Yellow; Pass Criteria row White)
        int assessStartRow = r;
        List<TopicAssessment> assessList = assessments != null ? assessments : Collections.emptyList();
        if (assessList.isEmpty()) {
            Row row = sheet.createRow(r++);
            row.setHeightInPoints(20f);
            setTextCell(row, 0, "10", styles.lightGreenBoldCenterBordered);
            setTextCell(row, 1, "Assessment Scheme", styles.lightGreenBoldBordered);
            setTextCell(row, 2, "Final Test", styles.lightGreenPlainBordered);
            setNumberCell(row, 3, 1, styles.yellowCenterBordered);
            setNumberCell(row, 4, 100, styles.yellowCenterBordered);
            setTextCell(row, 5, "", styles.yellowPlainBordered);
        } else {
            for (int i = 0; i < assessList.size(); i++) {
                TopicAssessment a = assessList.get(i);
                Row row = sheet.createRow(r++);
                row.setHeightInPoints(20f);
                setTextCell(row, 0, i == 0 ? "10" : "", styles.lightGreenBoldCenterBordered);
                setTextCell(row, 1, i == 0 ? "Assessment Scheme" : "", styles.lightGreenBoldBordered);
                String aName = a.getAssessmentType() != null && a.getAssessmentType().getName() != null
                        ? a.getAssessmentType().getName()
                        : "Assessment " + (i + 1);
                setTextCell(row, 2, aName, styles.lightGreenPlainBordered);
                setNumberCell(row, 3, a.getQuantity() != null ? a.getQuantity() : 1, styles.yellowCenterBordered);
                setNumberCell(row, 4, a.getWeightPercent() != null ? a.getWeightPercent().intValue() : 0, styles.yellowCenterBordered);
                setTextCell(row, 5, a.getNote() != null ? a.getNote() : "", styles.yellowPlainBordered);
            }
        }

        // Pass Criteria Row as the last row of Assessment Scheme (Col C Light Green, Notes White)
        Row pcRow = sheet.createRow(r++);
        int pcRowNum = r - 1;
        pcRow.setHeightInPoints(35f);
        setTextCell(pcRow, 0, "", styles.lightGreenBoldCenterBordered);
        setTextCell(pcRow, 1, "", styles.lightGreenBoldBordered);
        setTextCell(pcRow, 2, "Pass Criteria", styles.lightGreenBoldBordered);
        String passScoreStr = topic.getPassingScore() != null ? topic.getPassingScore().stripTrailingZeros().toPlainString() : "6";
        setTextCell(pcRow, 3, passScoreStr, styles.boldCenterBordered);
        String defaultPcNote = "Total topic GPA >= " + passScoreStr + "/10\n-----------------------------\nCompleted 100% Online video, Quiz, Assignments, Labs, Final Test";
        String pcNote = topic.getPassCriteriaNote() != null && !topic.getPassCriteriaNote().isBlank()
                ? topic.getPassCriteriaNote()
                : defaultPcNote;
        setTextCell(pcRow, 4, pcNote, styles.wrapBordered);
        setTextCell(pcRow, 5, "", styles.wrapBordered);
        mergeAndBorder(styles, sheet, pcRowNum, pcRowNum, 4, 5);

        int assessEndRow = r - 1;
        mergeAndBorder(styles, sheet, assessStartRow, assessEndRow, 0, 0);
        mergeAndBorder(styles, sheet, assessStartRow, assessEndRow, 1, 1);

        // 11. Training Delivery Principles (Col A, B, C Light Green; Training & Re-test Yellow; Others White)
        int princStartRow = r;
        String retestNote = "Only allow each student to retake the test up to "
                + (topic.getMaxRetakeCount() != null ? topic.getMaxRetakeCount() : 2)
                + " times; Re-exam the same structure as the Final Test";

        Object[][] principles = {
                {"Trainees", topic.getTraineePrinciples() != null ? topic.getTraineePrinciples() : "Qualified entry test and passed interview of Fresher program\nLess than or equals 20 students in the class", null},
                {"Trainer", topic.getTrainerPrinciples() != null ? topic.getTrainerPrinciples() : "- Trainer and mentor has a good knowledge of the topic that has been evaluated by FA", null},
                {"Training", topic.getTrainingPrinciples() != null ? topic.getTrainingPrinciples() : "- Trainee actively self-learn at day 1 of each topic\n- Trainer/Mentor conducts the workshop at day 2 of each topic\n- Trainees have 1 final test at the end of the course", null},
                {"Re-Test", topic.getMaxRetakeCount() != null ? String.valueOf(topic.getMaxRetakeCount()) : "2", retestNote},
                {"Marking", topic.getMarkingPrinciples() != null ? topic.getMarkingPrinciples() : "- Trainer marks students on Assignments, Final Exam Theory, Final Exam Practice\n- If the trainees have to retake test, the score will be calculated:\n+ The score >=6, the score will be 6\n+ The scroe <6, the score will be that score", null},
                {"Waiver Criteria", topic.getWaiverCriteria() != null ? topic.getWaiverCriteria() : "Students pass the quick test\nTrainer Audit: rank B or up", null},
                {"Others", topic.getOtherPrinciples() != null && !topic.getOtherPrinciples().isBlank() ? topic.getOtherPrinciples() : "N/A", null}
        };

        for (int i = 0; i < principles.length; i++) {
            Row row = sheet.createRow(r++);
            int pRowNum = r - 1;
            row.setHeightInPoints(i == 0 || i == 2 || i == 4 ? 40f : 24f);

            setTextCell(row, 0, i == 0 ? "11" : "", styles.lightGreenBoldCenterBordered);
            setTextCell(row, 1, i == 0 ? "Training Delivery Principles" : "", styles.lightGreenBoldBordered);
            setTextCell(row, 2, (String) principles[i][0], styles.lightGreenPlainBordered);

            String val = (String) principles[i][1];
            String note = (String) principles[i][2];

            if ("Re-Test".equals(principles[i][0])) {
                setTextCell(row, 3, val, styles.yellowCenterBordered);
                setTextCell(row, 4, note != null ? note : "", styles.yellowWrapBordered);
                setTextCell(row, 5, "", styles.yellowWrapBordered);
                mergeAndBorder(styles, sheet, pRowNum, pRowNum, 4, 5);
            } else if ("Training".equals(principles[i][0])) {
                setTextCell(row, 3, val != null ? val : "N/A", styles.yellowWrapBordered);
                fillEmptyCells(row, 4, 5, styles.yellowWrapBordered);
                mergeAndBorder(styles, sheet, pRowNum, pRowNum, 3, 5);
            } else {
                setTextCell(row, 3, val != null ? val : "N/A", styles.wrapBordered);
                fillEmptyCells(row, 4, 5, styles.wrapBordered);
                mergeAndBorder(styles, sheet, pRowNum, pRowNum, 3, 5);
            }
        }
        int princEndRow = r - 1;
        mergeAndBorder(styles, sheet, princStartRow, princEndRow, 0, 0);
        mergeAndBorder(styles, sheet, princStartRow, princEndRow, 1, 1);

        // Technical Group master list starting below Item 11
        r += 2; // 2 spacer rows
        Row tgHeaderRow = sheet.createRow(r++);
        tgHeaderRow.setHeightInPoints(20f);
        setTextCell(tgHeaderRow, 1, "Technical group", styles.boldText);

        List<TechnicalGroup> tgList = technicalGroups != null ? technicalGroups : Collections.emptyList();
        for (TechnicalGroup tg : tgList) {
            Row tgRow = sheet.createRow(r++);
            tgRow.setHeightInPoints(18f);
            setTextCell(tgRow, 1, tg.getName() != null ? tg.getName() : "", styles.plainText);
        }
    }

    // =========================================================================
    // SHEET 2: SCHEDULEDETAIL
    // =========================================================================
    private static void buildScheduleSheet(
            XSSFWorkbook wb,
            StylesHolder styles,
            Topic topic,
            List<TopicChapter> chapters,
            Map<Long, List<TopicSession>> sessionsByChapterId,
            Map<Long, List<TopicActivity>> activitiesBySessionId
    ) {
        // EXACT sheet name requested: ScheduleDetail
        XSSFSheet sheet = wb.createSheet("ScheduleDetail");
        sheet.setDisplayGridlines(true);
        sheet.createFreezePane(0, 2);

        // Setup 9 column widths
        int[] colWidths = {
                8 * 256,   // A: Chapter No
                32 * 256,  // B: Chapter Name
                12 * 256,  // C: Session No
                38 * 256,  // D: Content
                28 * 256,  // E: Learning Objectives
                22 * 256,  // F: Delivery Type
                16 * 256,  // G: Duration (mins)
                18 * 256,  // H: Training Format
                35 * 256   // I: Logistics & General Notes
        };
        for (int i = 0; i < colWidths.length; i++) {
            sheet.setColumnWidth(i, colWidths[i]);
        }

        // Title row (Row 0): "[Topic Name] Syllabus" on Light Green
        Row titleRow = sheet.createRow(0);
        titleRow.setHeightInPoints(24f);
        Cell tCell = titleRow.createCell(0);
        String name = topic.getName() != null ? topic.getName() : "Topic";
        tCell.setCellValue(name + " Syllabus");
        tCell.setCellStyle(styles.lightGreenTitleStyle);
        fillEmptyCells(titleRow, 1, 8, styles.lightGreenTitleStyle);
        mergeAndBorder(styles, sheet, 0, 0, 0, 8);

        // Header Row (Row 1): All headers in LIGHT GREEN
        Row headerRow = sheet.createRow(1);
        headerRow.setHeightInPoints(28f);

        setTextCell(headerRow, 0, "Training Unit/Chapter", styles.lightGreenHeaderStyle);
        setTextCell(headerRow, 1, "", styles.lightGreenHeaderStyle);
        setTextCell(headerRow, 2, "Session", styles.lightGreenHeaderStyle);
        setTextCell(headerRow, 3, "Content", styles.lightGreenHeaderStyle);
        setTextCell(headerRow, 4, "Learning Objectives", styles.lightGreenHeaderStyle);
        setTextCell(headerRow, 5, "Delivery Type", styles.lightGreenHeaderStyle);
        setTextCell(headerRow, 6, "Duration (mins)", styles.lightGreenHeaderStyle);
        setTextCell(headerRow, 7, "Training Format", styles.lightGreenHeaderStyle);
        setTextCell(headerRow, 8, "Training Materials / Logistics & General Notes\n(Required, For Reference, etc.)", styles.lightGreenHeaderStyle);

        CellRangeAddress chapHeaderRegion = new CellRangeAddress(1, 1, 0, 1);
        sheet.addMergedRegion(chapHeaderRegion);
        applyRegionBorders(styles, chapHeaderRegion, sheet);

        int currentRow = 2;
        List<TopicChapter> chapterList = chapters != null ? chapters : Collections.emptyList();

        Map<String, Integer> scheduleMinsByType = new LinkedHashMap<>();
        int totalScheduleMins = 0;

        for (int cIdx = 0; cIdx < chapterList.size(); cIdx++) {
            TopicChapter chapter = chapterList.get(cIdx);
            int chapterStartRow = currentRow;
            int chapOrder = chapter.getOrderNo() != null ? chapter.getOrderNo() : (cIdx + 1);

            List<TopicSession> sessions = sessionsByChapterId != null
                    ? sessionsByChapterId.getOrDefault(chapter.getId(), Collections.emptyList())
                    : Collections.emptyList();

            if (sessions.isEmpty()) {
                Row row = sheet.createRow(currentRow++);
                row.setHeightInPoints(20f);
                setNumberCell(row, 0, chapOrder, styles.yellowBoldCenterBordered);
                setTextCell(row, 1, chapter.getName() != null ? chapter.getName() : "", styles.yellowBoldBordered);
                fillEmptyCells(row, 2, 8, styles.plainBordered);
            } else {
                for (int sIdx = 0; sIdx < sessions.size(); sIdx++) {
                    TopicSession session = sessions.get(sIdx);
                    int sessionStartRow = currentRow;
                    int sessNo = session.getSessionNo() != null ? session.getSessionNo() : (sIdx + 1);

                    List<TopicActivity> activities = activitiesBySessionId != null
                            ? activitiesBySessionId.getOrDefault(session.getId(), Collections.emptyList())
                            : Collections.emptyList();

                    if (activities.isEmpty()) {
                        Row row = sheet.createRow(currentRow++);
                        row.setHeightInPoints(20f);
                        setNumberCell(row, 0, chapOrder, styles.yellowBoldCenterBordered);
                        setTextCell(row, 1, chapter.getName() != null ? chapter.getName() : "", styles.yellowBoldBordered);
                        setNumberCell(row, 2, sessNo, styles.lightGreenCenterBordered);
                        setTextCell(row, 3, session.getContent() != null ? session.getContent() : "", styles.wrapBordered);
                        setTextCell(row, 4, "", styles.plainBordered);
                        setTextCell(row, 5, "", styles.plainBordered);
                        setTextCell(row, 6, "", styles.plainBordered);
                        setTextCell(row, 7, "", styles.plainBordered);
                        setTextCell(row, 8, session.getNote() != null ? session.getNote() : "", styles.wrapBordered);
                    } else {
                        for (int aIdx = 0; aIdx < activities.size(); aIdx++) {
                            TopicActivity act = activities.get(aIdx);
                            Row row = sheet.createRow(currentRow++);
                            row.setHeightInPoints(22f);

                            setNumberCell(row, 0, chapOrder, styles.yellowBoldCenterBordered);
                            setTextCell(row, 1, chapter.getName() != null ? chapter.getName() : "", styles.yellowBoldBordered);
                            setNumberCell(row, 2, sessNo, styles.lightGreenCenterBordered);

                            setTextCell(row, 3, act.getContent() != null ? act.getContent() : "", styles.wrapBordered);
                            setTextCell(row, 4, act.getLearningObjectives() != null ? act.getLearningObjectives() : "", styles.wrapBordered);

                            String dt = act.getDeliveryType() != null && act.getDeliveryType().getName() != null
                                    ? act.getDeliveryType().getName()
                                    : "Other";
                            setTextCell(row, 5, dt, styles.plainBordered);

                            int dur = act.getDurationMinutes() != null ? act.getDurationMinutes() : 0;
                            setNumberCell(row, 6, dur, styles.rightBordered);
                            scheduleMinsByType.put(dt, scheduleMinsByType.getOrDefault(dt, 0) + dur);
                            totalScheduleMins += dur;

                            String tf = act.getTrainingFormat() != null && act.getTrainingFormat().getName() != null
                                    ? act.getTrainingFormat().getName()
                                    : "Offline";
                            setTextCell(row, 7, tf, styles.centerBordered);

                            String matNote = act.getMaterialsNote() != null && !act.getMaterialsNote().isBlank()
                                    ? act.getMaterialsNote()
                                    : (session.getNote() != null ? session.getNote() : "");
                            setTextCell(row, 8, matNote, styles.wrapBordered);
                        }
                    }

                    int sessionEndRow = currentRow - 1;
                    if (sessionEndRow > sessionStartRow) {
                        mergeAndBorder(styles, sheet, sessionStartRow, sessionEndRow, 2, 2);
                    }
                }
            }

            int chapterEndRow = currentRow - 1;
            if (chapterEndRow > chapterStartRow) {
                mergeAndBorder(styles, sheet, chapterStartRow, chapterEndRow, 0, 0);
                mergeAndBorder(styles, sheet, chapterStartRow, chapterEndRow, 1, 1);
            }
        }

        // Summary table at the bottom of ScheduleDetail sheet (Light Green matching reference)
        currentRow++; // 1 empty spacer row

        Row sHeaderRow = sheet.createRow(currentRow++);
        sHeaderRow.setHeightInPoints(20f);
        setTextCell(sHeaderRow, 5, "Delivery Type", styles.lightGreenHeaderStyle);
        setTextCell(sHeaderRow, 6, "Duration (mins)", styles.lightGreenHeaderStyle);
        setTextCell(sHeaderRow, 7, "Proportion", styles.lightGreenHeaderStyle);

        for (String dt : FIXED_DELIVERY_TYPES) {
            Row sRow = sheet.createRow(currentRow++);
            sRow.setHeightInPoints(20f);
            setTextCell(sRow, 5, dt, styles.lightGreenPlainBordered);

            int dur = scheduleMinsByType.getOrDefault(dt, 0);
            setNumberCell(sRow, 6, dur, styles.lightGreenCenterBordered);

            double ratio = totalScheduleMins > 0 ? ((double) dur / totalScheduleMins) : 0.0;
            // Proportion formatted as % (e.g. 23.1%, 15.4%, 46.2%, 0.0%)
            setDoubleCell(sRow, 7, ratio, styles.lightGreenPercentBordered);
        }

        // Total row
        Row totRow = sheet.createRow(currentRow++);
        totRow.setHeightInPoints(22f);
        setTextCell(totRow, 5, "Total", styles.lightGreenHeaderStyle);
        setNumberCell(totRow, 6, totalScheduleMins, styles.lightGreenCenterBordered);
        setDoubleCell(totRow, 7, 1.0, styles.lightGreenPercentBordered);
    }

    // =========================================================================
    // SHEET 3: AUTHOR AND REC OF CHANGES
    // =========================================================================
    private static void buildVersionManagementSheet(
            XSSFWorkbook wb,
            StylesHolder styles,
            Topic topic,
            UserDirectoryClient.UserSummary creator
    ) {
        // EXACT sheet name requested: Author and Rec of Changes
        XSSFSheet sheet = wb.createSheet("Author and Rec of Changes");
        sheet.setDisplayGridlines(true);

        sheet.setColumnWidth(0, 5 * 256);  // A: Spacer
        sheet.setColumnWidth(1, 16 * 256); // B: Role / Date
        sheet.setColumnWidth(2, 28 * 256); // C: Name / Changes
        sheet.setColumnWidth(3, 20 * 256); // D: Account / Version
        sheet.setColumnWidth(4, 24 * 256); // E: Unit / Action
        sheet.setColumnWidth(5, 36 * 256); // F: Notes / Description

        int r = 0;

        // Title 1: AUTHORSHIP (Cols A..F merged on Light Green)
        Row rAuthor = sheet.createRow(r++);
        rAuthor.setHeightInPoints(22f);
        setTextCell(rAuthor, 0, "AUTHORSHIP", styles.lightGreenBoldBordered);
        fillEmptyCells(rAuthor, 1, 5, styles.lightGreenBoldBordered);
        mergeAndBorder(styles, sheet, r - 1, r - 1, 0, 5);

        // Header for Authorship (Cols B..F): LIGHT GREEN
        Row authHeader = sheet.createRow(r++);
        authHeader.setHeightInPoints(22f);
        setTextCell(authHeader, 0, "", styles.plainBordered);
        String[] authCols = {"Role", "Name", "Account", "Unit", "Notes"};
        for (int i = 0; i < authCols.length; i++) {
            setTextCell(authHeader, i + 1, authCols[i], styles.lightGreenHeaderStyle);
        }

        String creatorName = creator != null && creator.fullName() != null ? creator.fullName() : "Administrator";
        String creatorAccount = creator != null
                ? (creator.userCode() != null ? creator.userCode() : (creator.email() != null ? creator.email() : "admin"))
                : "admin";
        String creatorDept = "FSA.NLS";

        // Creator Row
        Row crRow = sheet.createRow(r++);
        crRow.setHeightInPoints(20f);
        setTextCell(crRow, 1, "Creator", styles.plainBordered);
        setTextCell(crRow, 2, creatorName, styles.plainBordered);
        setTextCell(crRow, 3, creatorAccount, styles.plainBordered);
        setTextCell(crRow, 4, creatorDept, styles.plainBordered);
        setTextCell(crRow, 5, "", styles.plainBordered);

        // Reviewer Row
        Row revRow = sheet.createRow(r++);
        revRow.setHeightInPoints(20f);
        setTextCell(revRow, 1, "Reviewer", styles.plainBordered);
        setTextCell(revRow, 2, "", styles.plainBordered);
        setTextCell(revRow, 3, "", styles.plainBordered);
        setTextCell(revRow, 4, "", styles.plainBordered);
        setTextCell(revRow, 5, "", styles.plainBordered);

        // Approver Row
        Row appRow = sheet.createRow(r++);
        appRow.setHeightInPoints(20f);
        setTextCell(appRow, 1, "Approver", styles.plainBordered);
        setTextCell(appRow, 2, "", styles.plainBordered);
        setTextCell(appRow, 3, "", styles.plainBordered);
        setTextCell(appRow, 4, "", styles.plainBordered);
        setTextCell(appRow, 5, "", styles.plainBordered);

        r++; // Spacer

        // Title 2: RECORD OF CHANGES (Cols A..F merged on Light Green)
        Row rChanges = sheet.createRow(r++);
        rChanges.setHeightInPoints(22f);
        setTextCell(rChanges, 0, "RECORD OF CHANGES", styles.lightGreenBoldBordered);
        fillEmptyCells(rChanges, 1, 5, styles.lightGreenBoldBordered);
        mergeAndBorder(styles, sheet, r - 1, r - 1, 0, 5);

        Row rLegend = sheet.createRow(r++);
        rLegend.setHeightInPoints(18f);
        setTextCell(rLegend, 0, "*A - Added M - Modified D - Deleted", styles.plainText);

        r++; // Spacer

        // Header for Record of Changes (Cols B..F): LIGHT GREEN
        Row chgHeader = sheet.createRow(r++);
        chgHeader.setHeightInPoints(22f);
        setTextCell(chgHeader, 0, "", styles.plainBordered);
        String[] chgCols = {"Date", "Changes", "Version", "A*, M, D", "Description"};
        for (int i = 0; i < chgCols.length; i++) {
            setTextCell(chgHeader, i + 1, chgCols[i], styles.lightGreenHeaderStyle);
        }

        String createdDate = topic.getCreatedAt() != null
                ? topic.getCreatedAt().format(DATE_FMT)
                : LocalDate.now().format(DATE_FMT);

        Row chgRow = sheet.createRow(r++);
        chgRow.setHeightInPoints(20f);
        setTextCell(chgRow, 1, createdDate, styles.centerBordered);
        setTextCell(chgRow, 2, "Create new syllabus", styles.plainBordered);
        setTextCell(chgRow, 3, topic.getVersion() != null ? topic.getVersion() : "1", styles.centerBordered);
        setTextCell(chgRow, 4, "A", styles.centerBordered);
        setTextCell(chgRow, 5, "Create new syllabus, schedule", styles.plainBordered);
    }

    // =========================================================================
    // HELPER METHODS FOR CELL CREATION AND MERGING
    // =========================================================================
    private static void setTextCell(Row row, int col, String val, CellStyle style) {
        Cell cell = row.createCell(col);
        cell.setCellValue(val != null ? val : "");
        cell.setCellStyle(style);
    }

    private static void setNumberCell(Row row, int col, int val, CellStyle style) {
        Cell cell = row.createCell(col);
        cell.setCellValue(val);
        cell.setCellStyle(style);
    }

    private static void setDoubleCell(Row row, int col, double val, CellStyle style) {
        Cell cell = row.createCell(col);
        cell.setCellValue(val);
        cell.setCellStyle(style);
    }

    private static void fillEmptyCells(Row row, int startCol, int endCol, CellStyle style) {
        for (int c = startCol; c <= endCol; c++) {
            Cell cell = row.getCell(c);
            if (cell == null) {
                cell = row.createCell(c);
                cell.setCellValue("");
            }
            cell.setCellStyle(style);
        }
    }

    private static void mergeAndBorder(StylesHolder styles, Sheet sheet, int firstRow, int lastRow, int firstCol, int lastCol) {
        if (lastRow > firstRow || lastCol > firstCol) {
            CellRangeAddress region = new CellRangeAddress(firstRow, lastRow, firstCol, lastCol);
            sheet.addMergedRegion(region);
            applyRegionBorders(styles, region, sheet);
        }
    }

    private static void applyRegionBorders(StylesHolder styles, CellRangeAddress region, Sheet sheet) {
        RegionUtil.setBorderTop(BorderStyle.THIN, region, sheet);
        RegionUtil.setBorderBottom(BorderStyle.THIN, region, sheet);
        RegionUtil.setBorderLeft(BorderStyle.THIN, region, sheet);
        RegionUtil.setBorderRight(BorderStyle.THIN, region, sheet);
    }

    // =========================================================================
    // STYLES HOLDER
    // =========================================================================
    private static class StylesHolder {
        final CellStyle titleStyle;
        final CellStyle boldText;
        final CellStyle plainText;
        final CellStyle boldTextBordered;
        final CellStyle boldCenterBordered;
        final CellStyle plainBordered;
        final CellStyle wrapBordered;
        final CellStyle centerBordered;
        final CellStyle rightBordered;
        final CellStyle percentBordered;
        final CellStyle percentTotalStyle;
        final CellStyle totalCellStyle;

        // Custom Color Styles matching Hình 2 (FAMS Standard Template)
        final CellStyle yellowBoldBordered;
        final CellStyle yellowBoldCenterBordered;
        final CellStyle yellowPlainBordered;
        final CellStyle yellowItalicBordered;
        final CellStyle yellowCenterBordered;
        final CellStyle yellowWrapBordered;
        final CellStyle lightGreenTitleStyle;
        final CellStyle lightGreenBoldBordered;
        final CellStyle lightGreenBoldCenterBordered;
        final CellStyle lightGreenPlainBordered;
        final CellStyle lightGreenPercentBordered;
        final CellStyle lightGreenHeaderStyle;
        final CellStyle lightGreenCenterBordered;

        StylesHolder(XSSFWorkbook wb) {
            // Colors: Yellow (#FFFF00) and Light Green (#CCFFCC)
            XSSFColor yellowColor = new XSSFColor(new byte[]{(byte) 255, (byte) 255, (byte) 0}, null);
            XSSFColor lightGreenColor = new XSSFColor(new byte[]{(byte) 204, (byte) 255, (byte) 204}, null);

            Font fontTitle = wb.createFont();
            fontTitle.setFontName("Arial");
            fontTitle.setFontHeightInPoints((short) 16);
            fontTitle.setBold(true);
            fontTitle.setItalic(true);

            Font fontBold10 = wb.createFont();
            fontBold10.setFontName("Arial");
            fontBold10.setFontHeightInPoints((short) 10);
            fontBold10.setBold(true);

            Font fontItalic10 = wb.createFont();
            fontItalic10.setFontName("Arial");
            fontItalic10.setFontHeightInPoints((short) 10);
            fontItalic10.setItalic(true);

            Font fontPlain10 = wb.createFont();
            fontPlain10.setFontName("Arial");
            fontPlain10.setFontHeightInPoints((short) 10);

            titleStyle = wb.createCellStyle();
            titleStyle.setFont(fontTitle);
            titleStyle.setVerticalAlignment(VerticalAlignment.CENTER);

            boldText = wb.createCellStyle();
            boldText.setFont(fontBold10);
            boldText.setVerticalAlignment(VerticalAlignment.CENTER);

            plainText = wb.createCellStyle();
            plainText.setFont(fontPlain10);
            plainText.setVerticalAlignment(VerticalAlignment.CENTER);

            plainBordered = wb.createCellStyle();
            plainBordered.setFont(fontPlain10);
            plainBordered.setVerticalAlignment(VerticalAlignment.CENTER);
            setBorders(plainBordered);

            wrapBordered = wb.createCellStyle();
            wrapBordered.setFont(fontPlain10);
            wrapBordered.setWrapText(true);
            wrapBordered.setVerticalAlignment(VerticalAlignment.CENTER);
            setBorders(wrapBordered);

            boldTextBordered = wb.createCellStyle();
            boldTextBordered.setFont(fontBold10);
            boldTextBordered.setVerticalAlignment(VerticalAlignment.CENTER);
            setBorders(boldTextBordered);

            boldCenterBordered = wb.createCellStyle();
            boldCenterBordered.setFont(fontBold10);
            boldCenterBordered.setAlignment(HorizontalAlignment.CENTER);
            boldCenterBordered.setVerticalAlignment(VerticalAlignment.CENTER);
            setBorders(boldCenterBordered);

            centerBordered = wb.createCellStyle();
            centerBordered.setFont(fontPlain10);
            centerBordered.setAlignment(HorizontalAlignment.CENTER);
            centerBordered.setVerticalAlignment(VerticalAlignment.CENTER);
            setBorders(centerBordered);

            rightBordered = wb.createCellStyle();
            rightBordered.setFont(fontPlain10);
            rightBordered.setAlignment(HorizontalAlignment.RIGHT);
            rightBordered.setVerticalAlignment(VerticalAlignment.CENTER);
            setBorders(rightBordered);

            // PERCENTAGE FORMAT: 0.0% (e.g. 23.1%, 15.4%, 0.0%)
            percentBordered = wb.createCellStyle();
            percentBordered.setFont(fontPlain10);
            percentBordered.setAlignment(HorizontalAlignment.RIGHT);
            percentBordered.setVerticalAlignment(VerticalAlignment.CENTER);
            percentBordered.setDataFormat(wb.createDataFormat().getFormat("0.0%"));
            setBorders(percentBordered);

            percentTotalStyle = wb.createCellStyle();
            percentTotalStyle.setFont(fontBold10);
            percentTotalStyle.setAlignment(HorizontalAlignment.RIGHT);
            percentTotalStyle.setVerticalAlignment(VerticalAlignment.CENTER);
            percentTotalStyle.setDataFormat(wb.createDataFormat().getFormat("0.0%"));
            setBorders(percentTotalStyle);

            totalCellStyle = wb.createCellStyle();
            totalCellStyle.setFont(fontBold10);
            totalCellStyle.setAlignment(HorizontalAlignment.RIGHT);
            totalCellStyle.setVerticalAlignment(VerticalAlignment.CENTER);
            setBorders(totalCellStyle);

            // Yellow Styles (#FFFF00)
            yellowBoldBordered = wb.createCellStyle();
            yellowBoldBordered.setFont(fontBold10);
            yellowBoldBordered.setFillForegroundColor(yellowColor);
            yellowBoldBordered.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            yellowBoldBordered.setVerticalAlignment(VerticalAlignment.CENTER);
            setBorders(yellowBoldBordered);

            yellowBoldCenterBordered = wb.createCellStyle();
            yellowBoldCenterBordered.setFont(fontBold10);
            yellowBoldCenterBordered.setFillForegroundColor(yellowColor);
            yellowBoldCenterBordered.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            yellowBoldCenterBordered.setAlignment(HorizontalAlignment.CENTER);
            yellowBoldCenterBordered.setVerticalAlignment(VerticalAlignment.CENTER);
            setBorders(yellowBoldCenterBordered);

            yellowCenterBordered = wb.createCellStyle();
            yellowCenterBordered.setFont(fontPlain10);
            yellowCenterBordered.setFillForegroundColor(yellowColor);
            yellowCenterBordered.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            yellowCenterBordered.setAlignment(HorizontalAlignment.CENTER);
            yellowCenterBordered.setVerticalAlignment(VerticalAlignment.CENTER);
            setBorders(yellowCenterBordered);

            yellowPlainBordered = wb.createCellStyle();
            yellowPlainBordered.setFont(fontPlain10);
            yellowPlainBordered.setFillForegroundColor(yellowColor);
            yellowPlainBordered.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            yellowPlainBordered.setVerticalAlignment(VerticalAlignment.CENTER);
            setBorders(yellowPlainBordered);

            yellowWrapBordered = wb.createCellStyle();
            yellowWrapBordered.setFont(fontPlain10);
            yellowWrapBordered.setFillForegroundColor(yellowColor);
            yellowWrapBordered.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            yellowWrapBordered.setWrapText(true);
            yellowWrapBordered.setVerticalAlignment(VerticalAlignment.CENTER);
            setBorders(yellowWrapBordered);

            yellowItalicBordered = wb.createCellStyle();
            yellowItalicBordered.setFont(fontItalic10);
            yellowItalicBordered.setFillForegroundColor(yellowColor);
            yellowItalicBordered.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            yellowItalicBordered.setVerticalAlignment(VerticalAlignment.CENTER);
            setBorders(yellowItalicBordered);

            // Light Green Styles (#CCFFCC)
            lightGreenTitleStyle = wb.createCellStyle();
            lightGreenTitleStyle.setFont(fontTitle);
            lightGreenTitleStyle.setFillForegroundColor(lightGreenColor);
            lightGreenTitleStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            lightGreenTitleStyle.setVerticalAlignment(VerticalAlignment.CENTER);
            setBorders(lightGreenTitleStyle);

            lightGreenBoldBordered = wb.createCellStyle();
            lightGreenBoldBordered.setFont(fontBold10);
            lightGreenBoldBordered.setFillForegroundColor(lightGreenColor);
            lightGreenBoldBordered.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            lightGreenBoldBordered.setVerticalAlignment(VerticalAlignment.CENTER);
            setBorders(lightGreenBoldBordered);

            lightGreenBoldCenterBordered = wb.createCellStyle();
            lightGreenBoldCenterBordered.setFont(fontBold10);
            lightGreenBoldCenterBordered.setFillForegroundColor(lightGreenColor);
            lightGreenBoldCenterBordered.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            lightGreenBoldCenterBordered.setAlignment(HorizontalAlignment.CENTER);
            lightGreenBoldCenterBordered.setVerticalAlignment(VerticalAlignment.CENTER);
            setBorders(lightGreenBoldCenterBordered);

            lightGreenPlainBordered = wb.createCellStyle();
            lightGreenPlainBordered.setFont(fontPlain10);
            lightGreenPlainBordered.setFillForegroundColor(lightGreenColor);
            lightGreenPlainBordered.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            lightGreenPlainBordered.setVerticalAlignment(VerticalAlignment.CENTER);
            setBorders(lightGreenPlainBordered);

            lightGreenPercentBordered = wb.createCellStyle();
            lightGreenPercentBordered.setFont(fontPlain10);
            lightGreenPercentBordered.setFillForegroundColor(lightGreenColor);
            lightGreenPercentBordered.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            lightGreenPercentBordered.setAlignment(HorizontalAlignment.RIGHT);
            lightGreenPercentBordered.setVerticalAlignment(VerticalAlignment.CENTER);
            lightGreenPercentBordered.setDataFormat(wb.createDataFormat().getFormat("0.0%"));
            setBorders(lightGreenPercentBordered);

            lightGreenHeaderStyle = wb.createCellStyle();
            lightGreenHeaderStyle.setFont(fontBold10);
            lightGreenHeaderStyle.setFillForegroundColor(lightGreenColor);
            lightGreenHeaderStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            lightGreenHeaderStyle.setAlignment(HorizontalAlignment.CENTER);
            lightGreenHeaderStyle.setVerticalAlignment(VerticalAlignment.CENTER);
            lightGreenHeaderStyle.setWrapText(true);
            setBorders(lightGreenHeaderStyle);

            lightGreenCenterBordered = wb.createCellStyle();
            lightGreenCenterBordered.setFont(fontBold10);
            lightGreenCenterBordered.setFillForegroundColor(lightGreenColor);
            lightGreenCenterBordered.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            lightGreenCenterBordered.setAlignment(HorizontalAlignment.CENTER);
            lightGreenCenterBordered.setVerticalAlignment(VerticalAlignment.CENTER);
            setBorders(lightGreenCenterBordered);
        }

        private void setBorders(CellStyle cs) {
            cs.setBorderTop(BorderStyle.THIN);
            cs.setBorderBottom(BorderStyle.THIN);
            cs.setBorderLeft(BorderStyle.THIN);
            cs.setBorderRight(BorderStyle.THIN);
        }
    }
}
