package fa.training.courseservice.course_manager.services.calendar;

import fa.training.courseservice.course_manager.entites.CalendarBlock;
import fa.training.courseservice.course_manager.entites.CalendarDay;
import fa.training.courseservice.course_manager.entites.CalendarVersion;
import fa.training.courseservice.course_manager.entites.ScheduledActivity;
import fa.training.courseservice.course_manager.entites.TrainingClass;
import lombok.extern.slf4j.Slf4j;
import org.apache.poi.ss.usermodel.BorderStyle;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.HorizontalAlignment;
import org.apache.poi.ss.usermodel.IndexedColors;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.VerticalAlignment;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.usermodel.XSSFSheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Service to generate styled FAMS Training Calendar Excel files (.xlsx)
 * matching the official template specification.
 */
@Slf4j
public class CalendarExcelExporter {

    private static final DateTimeFormatter DATE_SLASH_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter DATE_DASH_FMT = DateTimeFormatter.ofPattern("dd-MM-yyyy");
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm");
    private static final DateTimeFormatter DATETIME_FMT = DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm");

    private static final Pattern BLOCK_TITLE_PATTERN = Pattern.compile("^\\[([^\\]]+)\\]\\s*(.*?)(?:\\s*\\(([^)]+)\\))?$");

    public static byte[] exportToExcel(CalendarVersion version, String type) {
        if ("standard".equalsIgnoreCase(type)) {
            return exportOverviewToExcel(version);
        }
        return exportDetailedToExcel(version);
    }

    /**
     * Exports the complete, styled 14-column Training Calendar in hierarchical format.
     */
    public static byte[] exportDetailedToExcel(CalendarVersion version) {
        try (XSSFWorkbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            XSSFSheet sheet = workbook.createSheet("Training Calendar");

            // Setup sheet view
            sheet.setDisplayGridlines(false);
            sheet.createFreezePane(0, 5);

            // Setup column widths (units of 1/256 character)
            int[] colWidths = {
                    7 * 256,   // A: Day No
                    62 * 256,  // B: Topic name
                    18 * 256,  // C: Format type
                    18 * 256,  // D: Learning Time
                    18 * 256,  // E: Person In Charge
                    22 * 256,  // F: Contribution Type
                    19 * 256,  // G: From Date/ Time
                    19 * 256,  // H: To Date/ Time
                    12 * 256,  // I: Venue
                    48 * 256,  // J: Notes
                    15 * 256,  // K: Staff Type
                    18 * 256,  // L: Topic Code
                    15 * 256,  // M: Topic Version
                    72 * 256   // N: Training Materials
            };
            for (int i = 0; i < colWidths.length; i++) {
                sheet.setColumnWidth(i, colWidths[i]);
            }

            // Create styles
            StylesHolder styles = new StylesHolder(workbook);

            // Compute overall start and end dates
            LocalDate minLearningDate = null;
            LocalDate maxLearningDate = null;
            List<CalendarBlock> blocks = version.getCalendarBlocks() != null ? version.getCalendarBlocks() : Collections.emptyList();
            for (CalendarBlock b : blocks) {
                if (b.getCalendarDays() != null) {
                    for (CalendarDay d : b.getCalendarDays()) {
                        if (!Boolean.TRUE.equals(d.getIsOffDay()) && d.getDate() != null) {
                            if (minLearningDate == null || d.getDate().isBefore(minLearningDate)) {
                                minLearningDate = d.getDate();
                            }
                            if (maxLearningDate == null || d.getDate().isAfter(maxLearningDate)) {
                                maxLearningDate = d.getDate();
                            }
                        }
                    }
                }
            }

            TrainingClass clazz = version.getTrainingClass();
            String classCode = clazz != null ? clazz.getCode() : "";
            LocalDate classStartDate = version.getClassStartDate() != null ? version.getClassStartDate()
                    : (minLearningDate != null ? minLearningDate : LocalDate.now());
            LocalDate classEndDate = maxLearningDate != null ? maxLearningDate
                    : (clazz != null && clazz.getExpectedEndDate() != null ? clazz.getExpectedEndDate() : classStartDate);

            // --- Row 1: Title ---
            Row row1 = sheet.createRow(0);
            row1.setHeightInPoints(26.25f);
            Cell cellA1 = row1.createCell(0);
            cellA1.setCellValue("Training Calendar");
            cellA1.setCellStyle(styles.titleStyle);

            // --- Row 2: Course Code & Legend ---
            Row row2 = sheet.createRow(1);
            row2.setHeightInPoints(23.0f);
            Cell cellB2 = row2.createCell(1);
            cellB2.setCellValue("Course Code");
            cellB2.setCellStyle(styles.metaLabelStyle);

            Cell cellC2 = row2.createCell(2);
            cellC2.setCellValue(classCode);
            cellC2.setCellStyle(styles.metaValueStyle);

            Cell cellE2 = row2.createCell(4);
            cellE2.setCellValue("Standard Module");
            cellE2.setCellStyle(styles.legendStandardStyle);

            Cell cellF2 = row2.createCell(5);
            cellF2.setCellValue("Addition Module");
            cellF2.setCellStyle(styles.legendAdditionStyle);

            // --- Row 3: Start Date ---
            Row row3 = sheet.createRow(2);
            row3.setHeightInPoints(14.0f);
            Cell cellB3 = row3.createCell(1);
            cellB3.setCellValue("Start Date");
            cellB3.setCellStyle(styles.metaLabelStyle);

            Cell cellC3 = row3.createCell(2);
            cellC3.setCellValue(classStartDate.format(DATE_DASH_FMT));
            cellC3.setCellStyle(styles.metaDateStyle);

            // --- Row 4: End Date ---
            Row row4 = sheet.createRow(3);
            row4.setHeightInPoints(14.0f);
            Cell cellB4 = row4.createCell(1);
            cellB4.setCellValue("End Date");
            cellB4.setCellStyle(styles.metaLabelStyle);

            Cell cellC4 = row4.createCell(2);
            cellC4.setCellValue(classEndDate.format(DATE_DASH_FMT));
            cellC4.setCellStyle(styles.metaDateStyle);

            // --- Row 5: Table Headers (14 columns) ---
            Row row5 = sheet.createRow(4);
            row5.setHeightInPoints(28.25f);
            String[] headers = {
                    "Day No",
                    "Topic name",
                    "Format type",
                    "Learning Time\n(Minutes)",
                    "Person  In Charge",
                    "Type of Training Contribution",
                    "From Date/ Time",
                    "To Date/ Time",
                    "Venue",
                    "Notes",
                    "Staff Type",
                    "Topic Code",
                    "Topic Version",
                    "Training Materials"
            };
            for (int i = 0; i < headers.length; i++) {
                Cell hCell = row5.createCell(i);
                hCell.setCellValue(headers[i]);
                hCell.setCellStyle(styles.headerStyle);
            }
            sheet.setAutoFilter(new CellRangeAddress(4, 4, 0, headers.length - 1));

            // --- Organize Days Chronologically by Date ---
            Map<LocalDate, List<CalendarDay>> daysByDate = new HashMap<>();
            Map<Long, BlockDateRange> blockDateRangeMap = new HashMap<>();

            for (CalendarBlock b : blocks) {
                if (b.getCalendarDays() != null) {
                    LocalDate bMin = null;
                    LocalDate bMax = null;
                    for (CalendarDay d : b.getCalendarDays()) {
                        if (!Boolean.TRUE.equals(d.getIsOffDay()) && d.getDate() != null) {
                            daysByDate.computeIfAbsent(d.getDate(), k -> new ArrayList<>()).add(d);
                            if (bMin == null || d.getDate().isBefore(bMin)) bMin = d.getDate();
                            if (bMax == null || d.getDate().isAfter(bMax)) bMax = d.getDate();
                        }
                    }
                    if (bMin != null && bMax != null) {
                        blockDateRangeMap.put(b.getId(), new BlockDateRange(bMin, bMax));
                    }
                }
            }

            List<LocalDate> sortedDates = new ArrayList<>(daysByDate.keySet());
            Collections.sort(sortedDates);

            Set<Long> blocksWithHeaderRendered = new HashSet<>();
            int currentRowIdx = 5;
            int globalDayNo = 1;

            for (LocalDate date : sortedDates) {
                List<CalendarDay> daysOnDate = daysByDate.get(date);
                // Sort days on the same date: by startSectionNo, then block sequenceNo
                daysOnDate.sort(Comparator
                        .comparing((CalendarDay d) -> d.getCalendarBlock() != null && d.getCalendarBlock().getStartSectionNo() != null
                                ? d.getCalendarBlock().getStartSectionNo() : 1)
                        .thenComparing(d -> d.getCalendarBlock() != null && d.getCalendarBlock().getSequenceNo() != null
                                ? d.getCalendarBlock().getSequenceNo() : 0));

                for (CalendarDay d : daysOnDate) {
                    CalendarBlock block = d.getCalendarBlock();
                    Long blockId = block != null ? block.getId() : null;

                    // 1. Render Block Header Row if not yet rendered for this block
                    if (blockId != null && !blocksWithHeaderRendered.contains(blockId)) {
                        blocksWithHeaderRendered.add(blockId);

                        Row blockHeaderRow = sheet.createRow(currentRowIdx);
                        blockHeaderRow.setHeightInPoints(18.0f);

                        // Fill all cells 0..13 with blockHeaderStyle so border and background are continuous
                        for (int c = 0; c < 14; c++) {
                            Cell cell = blockHeaderRow.createCell(c);
                            cell.setCellStyle(styles.blockHeaderStyle);
                        }

                        // Set values
                        blockHeaderRow.getCell(1).setCellValue(block.getTitle() != null ? block.getTitle() : "Topic");

                        BlockDateRange bRange = blockDateRangeMap.get(blockId);
                        if (bRange != null) {
                            blockHeaderRow.getCell(6).setCellValue(bRange.minDate.format(DATE_SLASH_FMT));
                            blockHeaderRow.getCell(7).setCellValue(bRange.maxDate.format(DATE_SLASH_FMT));
                        }

                        String tCode = extractTopicCode(block);
                        String tVer = extractTopicVersion(block);
                        if (tCode != null) blockHeaderRow.getCell(11).setCellValue(tCode);
                        if (tVer != null) blockHeaderRow.getCell(12).setCellValue(tVer);

                        // Merge B..F (col 1 to 5)
                        sheet.addMergedRegion(new CellRangeAddress(currentRowIdx, currentRowIdx, 1, 5));
                        currentRowIdx++;
                    }

                    // 2. Render Day / Session Header Row
                    Row sessionRow = sheet.createRow(currentRowIdx);
                    sessionRow.setHeightInPoints(18.0f);
                    for (int c = 0; c < 14; c++) {
                        Cell cell = sessionRow.createCell(c);
                        cell.setCellStyle(styles.sessionHeaderStyle);
                    }

                    sessionRow.getCell(0).setCellValue(String.valueOf(globalDayNo));
                    sessionRow.getCell(1).setCellValue(d.getName() != null ? d.getName() : "Day " + d.getDayNo());

                    // Session Time range
                    LocalTime minActTime = null;
                    LocalTime maxActTime = null;
                    if (d.getScheduledActivities() != null) {
                        for (ScheduledActivity a : d.getScheduledActivities()) {
                            if (a.getFromTime() != null) {
                                if (minActTime == null || a.getFromTime().isBefore(minActTime)) {
                                    minActTime = a.getFromTime();
                                }
                            }
                            if (a.getToTime() != null) {
                                if (maxActTime == null || a.getToTime().isAfter(maxActTime)) {
                                    maxActTime = a.getToTime();
                                }
                            }
                        }
                    }

                    int startSec = (block != null && block.getStartSectionNo() != null) ? block.getStartSectionNo() : 1;
                    if (minActTime == null) {
                        minActTime = (startSec >= 2) ? LocalTime.of(13, 0) : LocalTime.of(8, 0);
                    }
                    if (maxActTime == null) {
                        maxActTime = (startSec >= 2) ? LocalTime.of(17, 0) : LocalTime.of(12, 0);
                    }

                    sessionRow.getCell(6).setCellValue(date.format(DATE_DASH_FMT) + " " + minActTime.format(TIME_FMT));
                    sessionRow.getCell(7).setCellValue(date.format(DATE_DASH_FMT) + " " + maxActTime.format(TIME_FMT));

                    if (block != null) {
                        String tCode = extractTopicCode(block);
                        String tVer = extractTopicVersion(block);
                        if (tCode != null) sessionRow.getCell(11).setCellValue(tCode);
                        if (tVer != null) sessionRow.getCell(12).setCellValue(tVer);
                    }
                    currentRowIdx++;

                    // 3. Render Activity Rows
                    List<ScheduledActivity> acts = d.getScheduledActivities() != null ? d.getScheduledActivities() : Collections.emptyList();
                    List<ScheduledActivity> sortedActs = new ArrayList<>(acts);
                    sortedActs.sort(Comparator.comparing(a -> a.getOrderNo() != null ? a.getOrderNo() : 0));

                    for (ScheduledActivity a : sortedActs) {
                        Row actRow = sheet.createRow(currentRowIdx);
                        actRow.setHeightInPoints(16.5f);
                        for (int c = 0; c < 14; c++) {
                            Cell cell = actRow.createCell(c);
                            cell.setCellStyle(styles.activityCellStyle);
                        }

                        actRow.getCell(0).setCellValue(String.valueOf(globalDayNo));
                        actRow.getCell(1).setCellValue(a.getName() != null ? a.getName() : "");
                        actRow.getCell(1).setCellStyle(styles.activityWrapCellStyle);

                        // Format type
                        String formatStr = resolveFormatString(a);
                        if (formatStr != null) actRow.getCell(2).setCellValue(formatStr);

                        // Duration
                        if (a.getDurationMinutes() != null && a.getDurationMinutes() > 0) {
                            actRow.getCell(3).setCellValue(formatDuration(a.getDurationMinutes()));
                        }

                        // PIC
                        String pic = extractPic(a);
                        if (pic != null) actRow.getCell(4).setCellValue(pic);

                        // Contribution Type
                        if (a.getContributionType() != null) {
                            actRow.getCell(5).setCellValue(a.getContributionType().getDisplayName());
                        }

                        // From Time
                        if (a.getFromTime() != null) {
                            actRow.getCell(6).setCellValue(date.format(DATE_DASH_FMT) + " " + a.getFromTime().format(TIME_FMT));
                        }

                        // To Time
                        if (a.getToTime() != null) {
                            actRow.getCell(7).setCellValue(date.format(DATE_DASH_FMT) + " " + a.getToTime().format(TIME_FMT));
                        }

                        // Venue
                        if (a.getVenue() != null) actRow.getCell(8).setCellValue(a.getVenue());

                        // Notes
                        if (a.getNotes() != null) {
                            actRow.getCell(9).setCellValue(a.getNotes());
                            actRow.getCell(9).setCellStyle(styles.activityWrapCellStyle);
                        }

                        currentRowIdx++;
                    }
                }

                // 4. Blank row separating days
                Row emptyRow = sheet.createRow(currentRowIdx++);
                emptyRow.setHeightInPoints(16.5f);

                globalDayNo++;
            }

            workbook.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            log.error("Failed to export detailed training calendar to Excel", e);
            throw new RuntimeException("Error generating Excel export: " + e.getMessage(), e);
        }
    }

    /**
     * Exports a clean, styled overview of calendar blocks and days.
     */
    public static byte[] exportOverviewToExcel(CalendarVersion version) {
        try (XSSFWorkbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            XSSFSheet sheet = workbook.createSheet("Calendar Overview");
            sheet.setDisplayGridlines(false);
            sheet.createFreezePane(0, 5);

            StylesHolder styles = new StylesHolder(workbook);

            int[] colWidths = {
                    8 * 256,   // Sequence No
                    45 * 256,  // Block Title
                    20 * 256,  // Block Type
                    10 * 256,  // Day No
                    35 * 256,  // Day Name
                    16 * 256,  // Date
                    16 * 256,  // Day of Week
                    12 * 256,  // Off Day
                    15 * 256   // Activities Count
            };
            for (int i = 0; i < colWidths.length; i++) {
                sheet.setColumnWidth(i, colWidths[i]);
            }

            // Headers
            Row r0 = sheet.createRow(0);
            Cell c0 = r0.createCell(0);
            c0.setCellValue("Calendar Overview - " + version.getCalendarName());
            c0.setCellStyle(styles.titleStyle);

            Row hRow = sheet.createRow(4);
            hRow.setHeightInPoints(26f);
            String[] headers = {
                    "Seq", "Block Title", "Block Type", "Day No", "Day Name", "Date", "Day of Week", "Off Day", "Activities"
            };
            for (int i = 0; i < headers.length; i++) {
                Cell c = hRow.createCell(i);
                c.setCellValue(headers[i]);
                c.setCellStyle(styles.headerStyle);
            }
            sheet.setAutoFilter(new CellRangeAddress(4, 4, 0, headers.length - 1));

            int rowIdx = 5;
            for (CalendarBlock b : version.getCalendarBlocks()) {
                String blockTitle = b.getTitle();
                String blockType = b.getBlockType() != null ? b.getBlockType().name() : "";
                int seq = b.getSequenceNo() != null ? b.getSequenceNo() : 0;

                for (CalendarDay d : b.getCalendarDays()) {
                    Row row = sheet.createRow(rowIdx++);
                    row.setHeightInPoints(18f);

                    for (int i = 0; i < headers.length; i++) {
                        Cell c = row.createCell(i);
                        c.setCellStyle(styles.activityCellStyle);
                    }

                    row.getCell(0).setCellValue(seq);
                    row.getCell(1).setCellValue(blockTitle);
                    row.getCell(2).setCellValue(blockType);
                    row.getCell(3).setCellValue(d.getDayNo());
                    row.getCell(4).setCellValue(d.getName());
                    row.getCell(5).setCellValue(d.getDate() != null ? d.getDate().format(DATE_DASH_FMT) : "");
                    row.getCell(6).setCellValue(d.getDayOfWeek() != null ? d.getDayOfWeek().toString() : "");
                    row.getCell(7).setCellValue(Boolean.TRUE.equals(d.getIsOffDay()) ? "Yes" : "No");
                    row.getCell(8).setCellValue(d.getScheduledActivities() != null ? d.getScheduledActivities().size() : 0);
                }
            }

            workbook.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            log.error("Failed to export overview calendar to Excel", e);
            throw new RuntimeException("Error generating Excel overview: " + e.getMessage(), e);
        }
    }

    private static String extractTopicCode(CalendarBlock block) {
        if (block.getClassTopic() != null && block.getClassTopic().getTopic() != null) {
            return block.getClassTopic().getTopic().getCode();
        }
        if (block.getTitle() != null) {
            Matcher m = BLOCK_TITLE_PATTERN.matcher(block.getTitle().trim());
            if (m.find()) {
                return m.group(1);
            }
            if (block.getTitle().contains("Opening Ceremony")) {
                return "[OC] Opening Ceremony";
            }
        }
        return block.getTitle();
    }

    private static String extractTopicVersion(CalendarBlock block) {
        if (block.getClassTopic() != null && block.getClassTopic().getTopic() != null) {
            return block.getClassTopic().getTopic().getVersion();
        }
        if (block.getTitle() != null) {
            Matcher m = BLOCK_TITLE_PATTERN.matcher(block.getTitle().trim());
            if (m.find() && m.group(3) != null) {
                return m.group(3).trim();
            }
        }
        return null;
    }

    private static String extractPic(ScheduledActivity a) {
        if (a == null) return null;
        if (a.getPicCode() != null && !a.getPicCode().trim().isEmpty()) {
            return a.getPicCode().trim();
        }
        if (a.getPicName() != null && !a.getPicName().trim().isEmpty()) {
            return a.getPicName().trim();
        }
        return null;
    }

    private static String resolveFormatString(ScheduledActivity a) {
        if (a.getTrainingFormat() != null && a.getTrainingFormat().getName() != null) {
            String name = a.getTrainingFormat().getName();
            String lower = name.toLowerCase();
            if (lower.contains("offline") || lower.contains("classroom") || lower.contains("in-person")) {
                return "Offline";
            }
            if (lower.contains("online") || lower.contains("virtual")) {
                return "Online";
            }
            if (lower.contains("self")) {
                return "Self Learning";
            }
            if (lower.contains("homework")) {
                return "Homework";
            }
            return name;
        }
        if (a.getName() != null && a.getName().toLowerCase().contains("homework")) {
            return "Homework";
        }
        return null;
    }

    private static String formatDuration(int minutes) {
        if (minutes <= 0) return "";
        int h = minutes / 60;
        int m = minutes % 60;
        if (h > 0 && m > 0) {
            return h + "h " + m + "m";
        } else if (h > 0) {
            return h + "h";
        } else {
            return m + "m";
        }
    }

    private static class BlockDateRange {
        final LocalDate minDate;
        final LocalDate maxDate;

        BlockDateRange(LocalDate minDate, LocalDate maxDate) {
            this.minDate = minDate;
            this.maxDate = maxDate;
        }
    }

    private static class StylesHolder {
        final CellStyle titleStyle;
        final CellStyle metaLabelStyle;
        final CellStyle metaValueStyle;
        final CellStyle metaDateStyle;
        final CellStyle legendStandardStyle;
        final CellStyle legendAdditionStyle;
        final CellStyle headerStyle;
        final CellStyle blockHeaderStyle;
        final CellStyle sessionHeaderStyle;
        final CellStyle activityCellStyle;
        final CellStyle activityWrapCellStyle;

        StylesHolder(XSSFWorkbook wb) {
            Font fontTitle = wb.createFont();
            fontTitle.setFontName("Arial");
            fontTitle.setFontHeightInPoints((short) 18);
            fontTitle.setBold(true);

            Font fontBold11 = wb.createFont();
            fontBold11.setFontName("Arial");
            fontBold11.setFontHeightInPoints((short) 11);
            fontBold11.setBold(true);

            Font fontRegular11 = wb.createFont();
            fontRegular11.setFontName("Arial");
            fontRegular11.setFontHeightInPoints((short) 11);

            // 1. Title
            titleStyle = wb.createCellStyle();
            titleStyle.setFont(fontTitle);
            titleStyle.setVerticalAlignment(VerticalAlignment.CENTER);

            // 2. Meta Label
            metaLabelStyle = wb.createCellStyle();
            metaLabelStyle.setFont(fontBold11);
            metaLabelStyle.setVerticalAlignment(VerticalAlignment.CENTER);

            // 3. Meta Value
            metaValueStyle = wb.createCellStyle();
            metaValueStyle.setFont(fontRegular11);
            metaValueStyle.setVerticalAlignment(VerticalAlignment.CENTER);

            // 4. Meta Date
            metaDateStyle = wb.createCellStyle();
            metaDateStyle.setFont(fontRegular11);
            metaDateStyle.setVerticalAlignment(VerticalAlignment.CENTER);

            // 5. Legend Standard (Gray)
            legendStandardStyle = wb.createCellStyle();
            legendStandardStyle.setFont(fontBold11);
            legendStandardStyle.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
            legendStandardStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            legendStandardStyle.setAlignment(HorizontalAlignment.CENTER);
            legendStandardStyle.setVerticalAlignment(VerticalAlignment.CENTER);
            setThinBorders(legendStandardStyle);

            // 6. Legend Addition (Light Green)
            legendAdditionStyle = wb.createCellStyle();
            legendAdditionStyle.setFont(fontBold11);
            legendAdditionStyle.setFillForegroundColor(IndexedColors.LIGHT_GREEN.getIndex());
            legendAdditionStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            legendAdditionStyle.setAlignment(HorizontalAlignment.CENTER);
            legendAdditionStyle.setVerticalAlignment(VerticalAlignment.CENTER);
            setThinBorders(legendAdditionStyle);

            // 7. Table Header (Row 5)
            headerStyle = wb.createCellStyle();
            headerStyle.setFont(fontBold11);
            headerStyle.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            headerStyle.setAlignment(HorizontalAlignment.CENTER);
            headerStyle.setVerticalAlignment(VerticalAlignment.CENTER);
            headerStyle.setWrapText(true);
            setThinBorders(headerStyle);

            // 8. Block Header Row
            blockHeaderStyle = wb.createCellStyle();
            blockHeaderStyle.setFont(fontBold11);
            blockHeaderStyle.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
            blockHeaderStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            blockHeaderStyle.setVerticalAlignment(VerticalAlignment.CENTER);
            blockHeaderStyle.setWrapText(true);
            setThinBorders(blockHeaderStyle);

            // 9. Session Header Row
            sessionHeaderStyle = wb.createCellStyle();
            sessionHeaderStyle.setFont(fontBold11);
            sessionHeaderStyle.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
            sessionHeaderStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            sessionHeaderStyle.setVerticalAlignment(VerticalAlignment.CENTER);
            sessionHeaderStyle.setWrapText(true);
            setThinBorders(sessionHeaderStyle);

            // 10. Activity Cell (Regular)
            activityCellStyle = wb.createCellStyle();
            activityCellStyle.setFont(fontRegular11);
            activityCellStyle.setVerticalAlignment(VerticalAlignment.CENTER);
            setThinBorders(activityCellStyle);

            // 11. Activity Cell (Wrap Text)
            activityWrapCellStyle = wb.createCellStyle();
            activityWrapCellStyle.setFont(fontRegular11);
            activityWrapCellStyle.setVerticalAlignment(VerticalAlignment.CENTER);
            activityWrapCellStyle.setWrapText(true);
            setThinBorders(activityWrapCellStyle);
        }

        private static void setThinBorders(CellStyle style) {
            style.setBorderTop(BorderStyle.THIN);
            style.setBorderBottom(BorderStyle.THIN);
            style.setBorderLeft(BorderStyle.THIN);
            style.setBorderRight(BorderStyle.THIN);
            style.setTopBorderColor(IndexedColors.BLACK.getIndex());
            style.setBottomBorderColor(IndexedColors.BLACK.getIndex());
            style.setLeftBorderColor(IndexedColors.BLACK.getIndex());
            style.setRightBorderColor(IndexedColors.BLACK.getIndex());
        }
    }
}

