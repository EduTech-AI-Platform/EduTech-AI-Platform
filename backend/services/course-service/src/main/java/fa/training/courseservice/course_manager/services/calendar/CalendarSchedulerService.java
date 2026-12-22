package fa.training.courseservice.course_manager.services.calendar;

import fa.training.courseservice.course_manager.entites.CalendarBlock;
import fa.training.courseservice.course_manager.entites.CalendarDay;
import fa.training.courseservice.course_manager.entites.CalendarVersion;
import fa.training.courseservice.course_manager.entites.ClassTopic;
import fa.training.courseservice.course_manager.entites.Holiday;
import fa.training.courseservice.course_manager.entites.ScheduledActivity;
import fa.training.courseservice.course_manager.entites.SlotPattern;
import fa.training.courseservice.course_manager.entites.SlotSection;
import fa.training.courseservice.course_manager.entites.Topic;
import fa.training.courseservice.course_manager.entites.TopicActivity;
import fa.training.courseservice.course_manager.entites.TopicSession;
import fa.training.courseservice.course_manager.entites.TrainingClass;
import fa.training.courseservice.course_manager.entites.TrainingRoom;
import fa.training.courseservice.course_manager.enums.CalendarBlockType;
import fa.training.courseservice.course_manager.enums.CalendarStatus;
import fa.training.courseservice.course_manager.enums.ContributionType;
import fa.training.courseservice.course_manager.repositories.HolidayRepository;
import fa.training.courseservice.course_manager.repositories.SlotPatternRepository;
import fa.training.courseservice.course_manager.repositories.TopicActivityRepository;
import fa.training.courseservice.course_manager.repositories.TopicRepository;
import fa.training.courseservice.course_manager.repositories.TopicSessionRepository;
import fa.training.courseservice.course_manager.repositories.TrainingRoomRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class CalendarSchedulerService {

    HolidayRepository holidayRepository;
    SlotPatternRepository slotPatternRepository;
    TopicSessionRepository topicSessionRepository;
    TopicActivityRepository topicActivityRepository;
    TopicRepository topicRepository;
    TrainingRoomRepository trainingRoomRepository;

    /**
     * Lấy tập hợp ngày nghỉ lễ liên quan đến lớp đào tạo (ngày nghỉ chung + ngày nghỉ theo cơ sở).
     */
    public Set<LocalDate> getHolidayDates(Long academyBrandId) {
        List<Holiday> holidays = holidayRepository.findAll();
        if (holidays == null || holidays.isEmpty()) {
            return Collections.emptySet();
        }
        return holidays.stream()
                .filter(h -> Boolean.TRUE.equals(h.getIsActive()))
                .filter(h -> h.getDate() != null)
                .filter(h -> h.getAcademyBrand() == null || (academyBrandId != null && h.getAcademyBrand().getId().equals(academyBrandId)))
                .map(Holiday::getDate)
                .collect(Collectors.toSet());
    }

    /**
     * Tìm ngày học hợp lệ tiếp theo (bắt đầu từ fromDate inclusive) phù hợp với SlotPattern và không trùng ngày nghỉ lễ.
     */
    public LocalDate findNextValidLearningDate(LocalDate fromDate, SlotPattern slotPattern, Set<LocalDate> holidays) {
        LocalDate current = fromDate;
        Set<DayOfWeek> validDays = extractValidDaysOfWeek(slotPattern);

        int maxIterations = 365 * 2; // Safeguard
        int count = 0;
        while (count++ < maxIterations) {
            if (validDays.contains(current.getDayOfWeek()) && !holidays.contains(current)) {
                return current;
            }
            current = current.plusDays(1);
        }
        return fromDate;
    }

    /**
     * Tìm ngày trong tuần hợp lệ tiếp theo (bắt đầu từ fromDate inclusive) theo SlotPattern (không loại trừ holiday).
     */
    public LocalDate findNextValidSlotDate(LocalDate fromDate, SlotPattern slotPattern) {
        LocalDate current = fromDate;
        Set<DayOfWeek> validDays = extractValidDaysOfWeek(slotPattern);

        int maxIterations = 365 * 2;
        int count = 0;
        while (count++ < maxIterations) {
            if (validDays.contains(current.getDayOfWeek())) {
                return current;
            }
            current = current.plusDays(1);
        }
        return fromDate;
    }

    private Set<DayOfWeek> extractValidDaysOfWeek(SlotPattern slotPattern) {
        if (slotPattern != null && slotPattern.getSlotSections() != null && !slotPattern.getSlotSections().isEmpty()) {
            return slotPattern.getSlotSections().stream()
                    .map(SlotSection::getDayOfWeek)
                    .filter(Objects::nonNull)
                    .collect(Collectors.toSet());
        }
        // Mặc định Thứ 2 đến Thứ 6
        Set<DayOfWeek> defaultDays = new HashSet<>();
        defaultDays.add(DayOfWeek.MONDAY);
        defaultDays.add(DayOfWeek.TUESDAY);
        defaultDays.add(DayOfWeek.WEDNESDAY);
        defaultDays.add(DayOfWeek.THURSDAY);
        defaultDays.add(DayOfWeek.FRIDAY);
        return defaultDays;
    }

    /**
     * Sinh toàn bộ lịch ban đầu khi lớp học bắt đầu tạo phiên bản Calendar đầu tiên.
     */
    public CalendarVersion generateInitialCalendar(TrainingClass trainingClass, SlotPattern defaultPattern, String versionStr) {
        Long academyBrandId = trainingClass.getAcademyBrand() != null ? trainingClass.getAcademyBrand().getId() : null;
        Set<LocalDate> holidays = getHolidayDates(academyBrandId);

        LocalDate startDate = trainingClass.getActualStartDate();
        if (startDate == null) {
            startDate = trainingClass.getExpectedStartDate();
        }
        if (startDate == null) {
            startDate = LocalDate.now();
        }

        String calendarName = trainingClass.getCode() + "_TrainingCalendar_version_" + versionStr;

        CalendarVersion calendarVersion = CalendarVersion.builder()
                .trainingClass(trainingClass)
                .version(versionStr)
                .calendarName(calendarName)
                .status(CalendarStatus.DRAFT)
                .classStartDate(trainingClass.getExpectedStartDate() != null ? trainingClass.getExpectedStartDate() : startDate)
                .actualLearningStartDate(startDate)
                .calendarBlocks(new ArrayList<>())
                .build();

        LocalDate currentDate = startDate;

        // 1. Tạo Block 1: [OC] Opening Ceremony (EVENT)
        currentDate = findNextValidLearningDate(currentDate, defaultPattern, holidays);
        CalendarBlock ocBlock = CalendarBlock.builder()
                .calendarVersion(calendarVersion)
                .blockType(CalendarBlockType.EVENT)
                .title("[OC] Opening Ceremony")
                .sequenceNo(1)
                .slotPattern(defaultPattern)
                .startSectionNo(1)
                .startDate(currentDate)
                .endDate(currentDate)
                .calendarDays(new ArrayList<>())
                .build();

        CalendarDay ocDay = CalendarDay.builder()
                .calendarBlock(ocBlock)
                .dayNo(1)
                .name("Opening Ceremony & Orientation")
                .date(currentDate)
                .dayOfWeek(currentDate.getDayOfWeek())
                .isOffDay(false)
                .isFixedDate(false)
                .scheduledActivities(new ArrayList<>())
                .build();

        SlotSection ocSection = findMatchingSlotSection(defaultPattern, currentDate.getDayOfWeek(), 1);
        ScheduledActivity ocActivity = ScheduledActivity.builder()
                .calendarDay(ocDay)
                .orderNo(1)
                .name("Opening Ceremony")
                .contributionType(ContributionType.ADMINISTRATION)
                .slotSection(ocSection)
                .fromTime(ocSection != null ? ocSection.getStartTime() : LocalTime.of(8, 30))
                .toTime(ocSection != null ? ocSection.getEndTime() : LocalTime.of(12, 0))
                .durationMinutes(ocSection != null && ocSection.getDurationMinutes() != null ? ocSection.getDurationMinutes() : 210)
                .trainingRoom(trainingRoomRepository.findByCode("MEET_B").orElse(null))
                .venue(trainingRoomRepository.findByCode("MEET_B").map(TrainingRoom::getName).orElse(null))
                .notes("Welcoming new trainees, rules, regulations, program orientation")
                .build();
        ocDay.getScheduledActivities().add(ocActivity);
        ocBlock.getCalendarDays().add(ocDay);
        calendarVersion.getCalendarBlocks().add(ocBlock);

        // Sau Opening Ceremony, môn học tiếp theo bắt đầu từ ngày làm việc kế tiếp
        currentDate = currentDate.plusDays(1);

        // 2. Tạo các Block môn học (TOPIC) dựa trên ClassTopic của lớp
        List<ClassTopic> classTopics = trainingClass.getClassTopics();
        if (classTopics != null) {
            classTopics.sort(Comparator.comparing(ct -> ct.getSequenceNo() != null ? ct.getSequenceNo() : 0));

            int seq = 2;
            for (ClassTopic classTopic : classTopics) {
                if (classTopic.getTopic() == null) continue;

                currentDate = findNextValidLearningDate(currentDate, defaultPattern, holidays);

                String blockTitle = "[" + classTopic.getTopic().getCode() + "] "
                        + classTopic.getTopic().getName()
                        + (classTopic.getTopic().getVersion() != null ? " (" + classTopic.getTopic().getVersion() + ")" : "");

                CalendarBlock topicBlock = CalendarBlock.builder()
                        .calendarVersion(calendarVersion)
                        .classTopic(classTopic)
                        .blockType(CalendarBlockType.TOPIC)
                        .title(blockTitle)
                        .sequenceNo(seq++)
                        .slotPattern(defaultPattern)
                        .startSectionNo(1)
                        .calendarDays(new ArrayList<>())
                        .build();

                List<TopicSession> sessions = topicSessionRepository.findByChapter_Topic_IdOrderBySessionNoAsc(classTopic.getTopic().getId());

                LocalDate blockStartDate = currentDate;
                LocalDate blockEndDate = currentDate;

                if (sessions == null || sessions.isEmpty()) {
                    // Nếu Topic chưa có session chi tiết trong đề cương, tạo 1 ngày mặc định
                    CalendarDay defaultDay = CalendarDay.builder()
                            .calendarBlock(topicBlock)
                            .dayNo(1)
                            .name(classTopic.getTopic().getName())
                            .date(currentDate)
                            .dayOfWeek(currentDate.getDayOfWeek())
                            .isOffDay(false)
                            .isFixedDate(false)
                            .scheduledActivities(new ArrayList<>())
                            .build();

                    SlotSection sec = findMatchingSlotSection(defaultPattern, currentDate.getDayOfWeek(), 1);
                    ScheduledActivity defAct = ScheduledActivity.builder()
                            .calendarDay(defaultDay)
                            .orderNo(1)
                            .name("General Overview & Lectures")
                            .contributionType(ContributionType.LECTURE)
                            .slotSection(sec)
                            .fromTime(sec != null ? sec.getStartTime() : LocalTime.of(8, 30))
                            .toTime(sec != null ? sec.getEndTime() : LocalTime.of(12, 0))
                            .durationMinutes(sec != null && sec.getDurationMinutes() != null ? sec.getDurationMinutes() : 210)
                            .build();
                    defaultDay.getScheduledActivities().add(defAct);
                    topicBlock.getCalendarDays().add(defaultDay);

                    blockEndDate = currentDate;
                    currentDate = currentDate.plusDays(1);
                } else {
                    int dayNo = 1;
                    for (TopicSession session : sessions) {
                        currentDate = findNextValidLearningDate(currentDate, defaultPattern, holidays);
                        if (dayNo == 1) {
                            blockStartDate = currentDate;
                        }

                        String dayName = (session.getContent() != null && !session.getContent().isBlank())
                                ? session.getContent()
                                : ("Session " + session.getSessionNo());

                        CalendarDay day = CalendarDay.builder()
                                .calendarBlock(topicBlock)
                                .dayNo(dayNo++)
                                .name(dayName)
                                .date(currentDate)
                                .dayOfWeek(currentDate.getDayOfWeek())
                                .isOffDay(false)
                                .isFixedDate(false)
                                .sourceTopicSessionId(session.getId())
                                .scheduledActivities(new ArrayList<>())
                                .build();

                        List<TopicActivity> activities = topicActivityRepository.findBySessionIdOrderByOrderNoAsc(session.getId());
                        if (activities == null || activities.isEmpty()) {
                            SlotSection sec = findMatchingSlotSection(defaultPattern, currentDate.getDayOfWeek(), 1);
                            ScheduledActivity act = ScheduledActivity.builder()
                                    .calendarDay(day)
                                    .orderNo(1)
                                    .name(dayName)
                                    .contributionType(ContributionType.LECTURE)
                                    .slotSection(sec)
                                    .fromTime(sec != null ? sec.getStartTime() : LocalTime.of(8, 30))
                                    .toTime(sec != null ? sec.getEndTime() : LocalTime.of(12, 0))
                                    .durationMinutes(sec != null && sec.getDurationMinutes() != null ? sec.getDurationMinutes() : 210)
                                    .build();
                            day.getScheduledActivities().add(act);
                        } else {
                            int actOrder = 1;
                            // Spread activities over the day's sections (e.g. 4h + 4h => section 1 + section 2)
                            List<SlotSection> daySections = findDaySections(defaultPattern, currentDate.getDayOfWeek());
                            int secIdx = 0;
                            int usedInSec = 0;
                            for (TopicActivity ta : activities) {
                                int dur = ta.getDurationMinutes() != null ? ta.getDurationMinutes() : 120;
                                SlotSection sec = null;
                                if (!daySections.isEmpty()) {
                                    while (secIdx < daySections.size() - 1 && usedInSec > 0
                                            && usedInSec + dur > sectionMinutes(daySections.get(secIdx))) {
                                        secIdx++;
                                        usedInSec = 0;
                                    }
                                    sec = daySections.get(secIdx);
                                    usedInSec += dur;
                                }
                                ScheduledActivity act = ScheduledActivity.builder()
                                        .calendarDay(day)
                                        .orderNo(actOrder++)
                                        .name(ta.getContent() != null ? ta.getContent() : ("Activity " + ta.getOrderNo()))
                                        .contributionType(determineContributionType(ta.getContent()))
                                        .trainingFormat(ta.getTrainingFormat())
                                        .durationMinutes(dur)
                                        .slotSection(sec)
                                        .fromTime(sec != null ? sec.getStartTime() : LocalTime.of(8, 30))
                                        .toTime(sec != null ? sec.getEndTime() : LocalTime.of(12, 0))
                                        .notes(ta.getMaterialsNote())
                                        .sourceTopicActivityId(ta.getId())
                                        .build();
                                day.getScheduledActivities().add(act);
                            }
                        }

                        topicBlock.getCalendarDays().add(day);
                        blockEndDate = currentDate;
                        currentDate = currentDate.plusDays(1);
                    }
                }

                topicBlock.setStartDate(blockStartDate);
                topicBlock.setEndDate(blockEndDate);
                calendarVersion.getCalendarBlocks().add(topicBlock);
            }
        }

        return calendarVersion;
    }

    /**
     * Tái tính toán lại chuỗi ngày học của các block (hiệu ứng Domino Cascade).
     * Khi 1 block thay đổi slot pattern, hoặc thay đổi thứ tự, hoặc xóa/thêm ngày,
     * các block phía sau tự động nối tiếp ngày bắt đầu một cách chính xác.
     */
    public void recalculateCascade(CalendarVersion version, LocalDate newActualStartDate, Long academyBrandId) {
        if (version == null || version.getCalendarBlocks() == null || version.getCalendarBlocks().isEmpty()) {
            return;
        }
        if (newActualStartDate != null) {
            version.setActualLearningStartDate(newActualStartDate);
        }
        recalculateCascadeWithOverrides(version, Collections.emptyMap(), academyBrandId);
    }

    /**
     * Tái tính toán phân bổ ngày học dạng Domino có hỗ trợ ghi đè ngày bắt đầu tùy chỉnh cho một số block (Block Start Date Overrides).
     * Đảm bảo:
     * - Bảo toàn toàn bộ số ngày học của từng block (Duration Lock).
     * - Tuân thủ SlotPattern (bỏ qua ngày cuối tuần, ngày lễ).
     * - Các block phía sau tự động nối tiếp không bị overlap.
     */
    public void recalculateCascadeWithOverrides(CalendarVersion version,
                                                Map<Long, LocalDate> blockStartDateOverrides,
                                                Long academyBrandId) {
        if (version.getCalendarBlocks() == null || version.getCalendarBlocks().isEmpty()) {
            return;
        }

        Set<LocalDate> holidays = getHolidayDates(academyBrandId);
        LocalDate initialLearningStart = version.getActualLearningStartDate();
        if (initialLearningStart == null) {
            initialLearningStart = version.getClassStartDate() != null ? version.getClassStartDate() : LocalDate.now();
        }

        // Sắp xếp các block theo sequenceNo
        version.getCalendarBlocks().sort(Comparator.comparing(b -> b.getSequenceNo() != null ? b.getSequenceNo() : 0));

        // Theo dõi ngày kết thúc của từng luồng ca học (Slot Section Track: 1 = Sáng, 2 = Chiều, etc.)
        Map<Integer, LocalDate> prevSectionEndDates = new HashMap<>();
        LocalDate lastEventEndDate = null;

        for (CalendarBlock block : version.getCalendarBlocks()) {
            SlotPattern pattern = block.getSlotPattern();

            List<CalendarDay> days = block.getCalendarDays();
            if (days == null || days.isEmpty()) {
                block.setStartDate(null);
                block.setEndDate(null);
                continue;
            }

            int secNo = (block.getStartSectionNo() != null && block.getStartSectionNo() > 0)
                    ? block.getStartSectionNo() : 1;

            LocalDate currentDate = initialLearningStart;

            // 1. Kiểm tra ngày ghi đè (Manual Start Date Override) từ yêu cầu người dùng
            if (blockStartDateOverrides != null && block.getId() != null && blockStartDateOverrides.containsKey(block.getId())) {
                LocalDate requestedStart = blockStartDateOverrides.get(block.getId());
                if (requestedStart != null) {
                    currentDate = requestedStart;
                }
            } else {
                // 2. Không cho phép block bắt đầu trước khi block trước ĐÓ CÙNG CA HỌC kết thúc (tránh chồng chéo cùng ca)
                LocalDate prevEndInSameSection = prevSectionEndDates.get(secNo);
                if (prevEndInSameSection != null) {
                    LocalDate nextAvailable = prevEndInSameSection.plusDays(1);
                    if (currentDate.isBefore(nextAvailable)) {
                        currentDate = nextAvailable;
                    }
                }
            }

            // 2.b. EVENT block constraint:
            // - Nếu là EVENT block (như thi cử, lễ tổng kết): phải diễn ra sau khi TẤT CẢ các ca học trước đó kết thúc
            if (block.getBlockType() == CalendarBlockType.EVENT) {
                for (LocalDate prevEnd : prevSectionEndDates.values()) {
                    if (prevEnd != null) {
                        LocalDate nextDay = prevEnd.plusDays(1);
                        if (currentDate.isBefore(nextDay)) {
                            currentDate = nextDay;
                        }
                    }
                }
            }
            // - Các block đứng sau một EVENT block (như Lễ khai giảng Opening Ceremony): không được bắt đầu trước khi EVENT block kết thúc
            if (lastEventEndDate != null) {
                LocalDate minAfterEvent = lastEventEndDate.plusDays(1);
                if (currentDate.isBefore(minAfterEvent)) {
                    currentDate = minAfterEvent;
                }
            }

            // 3. Ràng buộc môn tiên quyết (Prerequisite - nếu có, bắt buộc học sau prerequisite bất kể ca nào)
            if (block.getPrerequisiteBlock() != null && block.getPrerequisiteBlock().getEndDate() != null) {
                LocalDate prereqAvailableDate = block.getPrerequisiteBlock().getEndDate().plusDays(1);
                if (prereqAvailableDate.isAfter(currentDate)) {
                    currentDate = prereqAvailableDate;
                }
            }

            days.sort(Comparator.comparing(d -> d.getDayNo() != null ? d.getDayNo() : 0));

            LocalDate blockStart = null;
            LocalDate blockEnd = null;

            for (CalendarDay day : days) {
                boolean isFixed = Boolean.TRUE.equals(day.getIsFixedDate());

                if (isFixed && day.getDate() != null) {
                    LocalDate target = day.getDate().isBefore(currentDate) ? currentDate : day.getDate();
                    currentDate = findNextValidLearningDate(target, pattern, holidays);
                    day.setDate(currentDate);
                    day.setDayOfWeek(currentDate.getDayOfWeek());
                    day.setIsOffDay(false);
                } else {
                    currentDate = findNextValidSlotDate(currentDate, pattern);
                    if (holidays.contains(currentDate)) {
                        day.setDate(currentDate);
                        day.setDayOfWeek(currentDate.getDayOfWeek());
                        day.setIsOffDay(true);
                    } else {
                        day.setDate(currentDate);
                        day.setDayOfWeek(currentDate.getDayOfWeek());
                        day.setIsOffDay(false);
                    }
                }

                if (blockStart == null) {
                    blockStart = day.getDate();
                }
                blockEnd = day.getDate();

                // Cập nhật ca học cho các hoạt động: bảo toàn section vốn có của hoạt động (tránh gộp các section của ngày),
                // nhưng nếu hoạt động có ca nhỏ hơn startSectionNo của block thì điều chỉnh lên ít nhất startSectionNo.
                if (day.getScheduledActivities() != null) {
                    for (ScheduledActivity act : day.getScheduledActivities()) {
                        int actSecNo = (act.getSlotSection() != null && act.getSlotSection().getSectionNo() != null)
                                ? act.getSlotSection().getSectionNo()
                                : secNo;
                        if (actSecNo < secNo) {
                            actSecNo = secNo;
                        }
                        SlotSection sec = findMatchingSlotSection(pattern, day.getDayOfWeek(), actSecNo);
                        if (sec != null) {
                            act.setSlotSection(sec);
                            if (act.getFromTime() == null) act.setFromTime(sec.getStartTime());
                            if (act.getToTime() == null) act.setToTime(sec.getEndTime());
                        }
                    }
                }

                currentDate = currentDate.plusDays(1);
            }

            block.setStartDate(blockStart);
            block.setEndDate(blockEnd);

            // Cập nhật ngày kết thúc cho từng ca học thực tế mà block này chiếm dụng
            Set<Integer> usedSections = new HashSet<>();
            for (CalendarDay d : days) {
                if (d.getScheduledActivities() != null) {
                    for (ScheduledActivity act : d.getScheduledActivities()) {
                        if (act.getSlotSection() != null && act.getSlotSection().getSectionNo() != null) {
                            int sNo = act.getSlotSection().getSectionNo();
                            usedSections.add(sNo);
                            LocalDate dDate = d.getDate();
                            if (dDate != null) {
                                LocalDate currentSecEnd = prevSectionEndDates.get(sNo);
                                if (currentSecEnd == null || dDate.isAfter(currentSecEnd)) {
                                    prevSectionEndDates.put(sNo, dDate);
                                }
                            }
                        }
                    }
                }
            }
            if (usedSections.isEmpty() && blockEnd != null) {
                prevSectionEndDates.put(secNo, blockEnd);
            }

            if (block.getBlockType() == CalendarBlockType.EVENT && blockEnd != null) {
                if (lastEventEndDate == null || blockEnd.isAfter(lastEventEndDate)) {
                    lastEventEndDate = blockEnd;
                }
            }
        }

        // Cập nhật lại ngày học thực tế của CalendarVersion (ngày sớm nhất trong tất cả các block)
        LocalDate earliestStart = null;
        for (CalendarBlock b : version.getCalendarBlocks()) {
            if (b.getStartDate() != null && (earliestStart == null || b.getStartDate().isBefore(earliestStart))) {
                earliestStart = b.getStartDate();
            }
        }
        if (earliestStart != null) {
            version.setActualLearningStartDate(earliestStart);
        }
    }

    /** Sections of the pattern that apply to the given weekday, ordered by section number. */
    private List<SlotSection> findDaySections(SlotPattern pattern, DayOfWeek dayOfWeek) {
        if (pattern == null || pattern.getSlotSections() == null) {
            return Collections.emptyList();
        }
        return pattern.getSlotSections().stream()
                .filter(s -> s.getDayOfWeek() == dayOfWeek)
                .filter(s -> s.getSectionNo() != null)
                .sorted(Comparator.comparing(SlotSection::getSectionNo))
                .collect(Collectors.toList());
    }

    private int sectionMinutes(SlotSection section) {
        Integer minutes = section.getDurationMinutes();
        return minutes != null ? minutes : Integer.MAX_VALUE;
    }

    private SlotSection findMatchingSlotSection(SlotPattern pattern, DayOfWeek dayOfWeek, Integer preferredSectionNo) {
        if (pattern == null || pattern.getSlotSections() == null || pattern.getSlotSections().isEmpty()) {
            return null;
        }
        int secNo = (preferredSectionNo != null && preferredSectionNo > 0) ? preferredSectionNo : 1;
        return pattern.getSlotSections().stream()
                .filter(s -> s.getDayOfWeek() == dayOfWeek)
                .filter(s -> s.getSectionNo() != null && s.getSectionNo().equals(secNo))
                .findFirst()
                .orElseGet(() -> pattern.getSlotSections().stream()
                        .filter(s -> s.getDayOfWeek() == dayOfWeek)
                        .findFirst()
                        .orElse(null));
    }

    private ContributionType determineContributionType(String content) {
        if (content == null) return ContributionType.LECTURE;
        String lower = content.toLowerCase();
        if (lower.contains("exam") || lower.contains("quiz") || lower.contains("test")) {
            return ContributionType.TEST_QUIZ;
        } else if (lower.contains("lab") || lower.contains("assignment") || lower.contains("practice")) {
            return ContributionType.ASSIGNMENT_LAB;
        } else if (lower.contains("ceremony") || lower.contains("orientation") || lower.contains("admin")) {
            return ContributionType.ADMINISTRATION;
        } else if (lower.contains("meeting")) {
            return ContributionType.CLASS_MEETING;
        } else if (lower.contains("mark") || lower.contains("grading")) {
            return ContributionType.MARK;
        }
        return ContributionType.LECTURE;
    }

    /**
     * Dựng block mẫu từ syllabus của một Topic (phục vụ Add topic with syllabus).
     */
    public CalendarBlock buildTopicBlockTemplate(Long topicId, SlotPattern defaultPattern, boolean combineActivities) {
        Topic topic = topicRepository.findById(topicId).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new IllegalArgumentException("Topic not found with id: " + topicId));

        String blockTitle = "[" + topic.getCode() + "] "
                + topic.getName()
                + (topic.getVersion() != null ? " (" + topic.getVersion() + ")" : "");

        CalendarBlock topicBlock = CalendarBlock.builder()
                .blockType(CalendarBlockType.TOPIC)
                .title(blockTitle)
                .sequenceNo(999)
                .slotPattern(defaultPattern)
                .startSectionNo(1)
                .calendarDays(new ArrayList<>())
                .build();

        List<TopicSession> sessions = topicSessionRepository.findByChapter_Topic_IdOrderBySessionNoAsc(topic.getId());

        if (sessions == null || sessions.isEmpty()) {
            CalendarDay defaultDay = CalendarDay.builder()
                    .calendarBlock(topicBlock)
                    .dayNo(1)
                    .name(topic.getName())
                    .dayOfWeek(DayOfWeek.MONDAY)
                    .isOffDay(false)
                    .isFixedDate(false)
                    .scheduledActivities(new ArrayList<>())
                    .build();

            SlotSection sec = findMatchingSlotSection(defaultPattern, DayOfWeek.MONDAY, 1);
            ScheduledActivity defAct = ScheduledActivity.builder()
                    .calendarDay(defaultDay)
                    .orderNo(1)
                    .name("General Overview & Lectures")
                    .contributionType(ContributionType.LECTURE)
                    .slotSection(sec)
                    .fromTime(sec != null ? sec.getStartTime() : LocalTime.of(8, 30))
                    .toTime(sec != null ? sec.getEndTime() : LocalTime.of(12, 0))
                    .durationMinutes(sec != null && sec.getDurationMinutes() != null ? sec.getDurationMinutes() : 210)
                    .build();
            defaultDay.getScheduledActivities().add(defAct);
            topicBlock.getCalendarDays().add(defaultDay);
        } else {
            int dayNo = 1;
            for (TopicSession session : sessions) {
                String dayName = (session.getContent() != null && !session.getContent().isBlank())
                        ? session.getContent()
                        : ("Session " + session.getSessionNo());

                CalendarDay day = CalendarDay.builder()
                        .calendarBlock(topicBlock)
                        .dayNo(dayNo++)
                        .name(dayName)
                        .dayOfWeek(DayOfWeek.MONDAY)
                        .isOffDay(false)
                        .isFixedDate(false)
                        .sourceTopicSessionId(session.getId())
                        .scheduledActivities(new ArrayList<>())
                        .build();

                List<TopicActivity> activities = topicActivityRepository.findBySessionIdOrderByOrderNoAsc(session.getId());
                if (activities == null || activities.isEmpty()) {
                    SlotSection sec = findMatchingSlotSection(defaultPattern, DayOfWeek.MONDAY, 1);
                    ScheduledActivity act = ScheduledActivity.builder()
                            .calendarDay(day)
                            .orderNo(1)
                            .name(dayName)
                            .contributionType(ContributionType.LECTURE)
                            .slotSection(sec)
                            .fromTime(sec != null ? sec.getStartTime() : LocalTime.of(8, 30))
                            .toTime(sec != null ? sec.getEndTime() : LocalTime.of(12, 0))
                            .durationMinutes(sec != null && sec.getDurationMinutes() != null ? sec.getDurationMinutes() : 210)
                            .build();
                    day.getScheduledActivities().add(act);
                } else {
                    List<TopicActivity> finalActivities = activities;
                    if (combineActivities) {
                        finalActivities = combineDayTopicActivities(activities);
                    }
                    int actOrder = 1;
                    List<SlotSection> daySections = findDaySections(defaultPattern, DayOfWeek.MONDAY);
                    int secIdx = 0;
                    int usedInSec = 0;
                    for (TopicActivity ta : finalActivities) {
                        int dur = ta.getDurationMinutes() != null ? ta.getDurationMinutes() : 120;
                        SlotSection sec = null;
                        if (!daySections.isEmpty()) {
                            while (secIdx < daySections.size() - 1 && usedInSec > 0
                                    && usedInSec + dur > sectionMinutes(daySections.get(secIdx))) {
                                secIdx++;
                                usedInSec = 0;
                            }
                            sec = daySections.get(secIdx);
                            usedInSec += dur;
                        }
                        ScheduledActivity act = ScheduledActivity.builder()
                                .calendarDay(day)
                                .orderNo(actOrder++)
                                .name(ta.getContent() != null ? ta.getContent() : ("Activity " + ta.getOrderNo()))
                                .contributionType(determineContributionType(ta.getContent()))
                                .trainingFormat(ta.getTrainingFormat())
                                .durationMinutes(dur)
                                .slotSection(sec)
                                .fromTime(sec != null ? sec.getStartTime() : LocalTime.of(8, 30))
                                .toTime(sec != null ? sec.getEndTime() : LocalTime.of(12, 0))
                                .notes(ta.getMaterialsNote())
                                .sourceTopicActivityId(ta.getId())
                                .build();
                        day.getScheduledActivities().add(act);
                    }
                }

                topicBlock.getCalendarDays().add(day);
            }
        }

        return topicBlock;
    }

    public CalendarDay createDayFromSession(CalendarBlock block, TopicSession session, int dayNo,
                                           LocalDate date, SlotPattern pattern, boolean combineActivities) {
        String dayName = (session.getContent() != null && !session.getContent().isBlank())
                ? session.getContent()
                : ("Session " + session.getSessionNo());

        DayOfWeek dow = date != null ? date.getDayOfWeek() : DayOfWeek.MONDAY;

        CalendarDay day = CalendarDay.builder()
                .calendarBlock(block)
                .dayNo(dayNo)
                .name(dayName)
                .date(date)
                .dayOfWeek(dow)
                .isOffDay(false)
                .isFixedDate(false)
                .sourceTopicSessionId(session.getId())
                .scheduledActivities(new ArrayList<>())
                .build();

        List<TopicActivity> activities = topicActivityRepository.findBySessionIdOrderByOrderNoAsc(session.getId());
        if (activities == null || activities.isEmpty()) {
            SlotSection sec = findMatchingSlotSection(pattern, dow, 1);
            ScheduledActivity act = ScheduledActivity.builder()
                    .calendarDay(day)
                    .orderNo(1)
                    .name(dayName)
                    .contributionType(ContributionType.LECTURE)
                    .slotSection(sec)
                    .fromTime(sec != null ? sec.getStartTime() : LocalTime.of(8, 30))
                    .toTime(sec != null ? sec.getEndTime() : LocalTime.of(12, 0))
                    .durationMinutes(sec != null && sec.getDurationMinutes() != null ? sec.getDurationMinutes() : 210)
                    .build();
            day.getScheduledActivities().add(act);
        } else {
            List<TopicActivity> finalActivities = activities;
            if (combineActivities) {
                finalActivities = combineDayTopicActivities(activities);
            }
            int actOrder = 1;
            List<SlotSection> daySections = findDaySections(pattern, dow);
            int secIdx = 0;
            int usedInSec = 0;
            for (TopicActivity ta : finalActivities) {
                int dur = ta.getDurationMinutes() != null ? ta.getDurationMinutes() : 120;
                SlotSection sec = null;
                if (!daySections.isEmpty()) {
                    while (secIdx < daySections.size() - 1 && usedInSec > 0
                            && usedInSec + dur > sectionMinutes(daySections.get(secIdx))) {
                        secIdx++;
                        usedInSec = 0;
                    }
                    sec = daySections.get(secIdx);
                    usedInSec += dur;
                }
                ScheduledActivity act = ScheduledActivity.builder()
                        .calendarDay(day)
                        .orderNo(actOrder++)
                        .name(ta.getContent() != null ? ta.getContent() : ("Activity " + ta.getOrderNo()))
                        .contributionType(determineContributionType(ta.getContent()))
                        .trainingFormat(ta.getTrainingFormat())
                        .durationMinutes(dur)
                        .slotSection(sec)
                        .fromTime(sec != null ? sec.getStartTime() : LocalTime.of(8, 30))
                        .toTime(sec != null ? sec.getEndTime() : LocalTime.of(12, 0))
                        .notes(ta.getMaterialsNote())
                        .sourceTopicActivityId(ta.getId())
                        .build();
                day.getScheduledActivities().add(act);
            }
        }
        return day;
    }

    /**
     * Tự động đồng bộ các session/activity mới nhất từ đề cương môn học vào bản DRAFT ban đầu.
     * Áp dụng khi người dùng mở lịch chưa qua chỉnh sửa lưu thủ công.
     */
    public boolean syncDraftWithTopicSyllabus(CalendarVersion version) {
        if (version == null || version.getCalendarBlocks() == null || version.getCalendarBlocks().isEmpty()) {
            return false;
        }

        TrainingClass trainingClass = version.getTrainingClass();
        Long academyBrandId = trainingClass != null && trainingClass.getAcademyBrand() != null
                ? trainingClass.getAcademyBrand().getId() : null;

        boolean anyChange = false;

        for (CalendarBlock block : version.getCalendarBlocks()) {
            if (block.getBlockType() != CalendarBlockType.TOPIC) {
                continue;
            }
            Topic topic = null;
            if (block.getClassTopic() != null) {
                topic = block.getClassTopic().getTopic();
            }
            if (topic == null || topic.getId() == null) {
                continue;
            }

            List<TopicSession> sessions = topicSessionRepository.findByChapter_Topic_IdOrderBySessionNoAsc(topic.getId());
            if (sessions == null || sessions.isEmpty()) {
                continue;
            }

            SlotPattern pattern = block.getSlotPattern();

            // Lấy danh sách session ID đã có trong block
            Set<Long> existingSessionIds = block.getCalendarDays().stream()
                    .map(CalendarDay::getSourceTopicSessionId)
                    .filter(Objects::nonNull)
                    .collect(Collectors.toSet());

            // Nếu block hiện tại chỉ có 1 day mặc định chưa gắn với session nào
            boolean onlyHasDefaultDay = block.getCalendarDays().size() == 1
                    && (block.getCalendarDays().get(0).getSourceTopicSessionId() == null);

            if (onlyHasDefaultDay) {
                clearDays(block);
                existingSessionIds.clear();
            }

            List<TopicSession> missingSessions = sessions.stream()
                    .filter(s -> !existingSessionIds.contains(s.getId()))
                    .collect(Collectors.toList());

            if (!missingSessions.isEmpty()) {
                anyChange = true;
                int currentDayNo = block.getCalendarDays().size() + 1;
                for (TopicSession s : missingSessions) {
                    CalendarDay newDay = createDayFromSession(block, s, currentDayNo++, null, pattern, false);
                    block.getCalendarDays().add(newDay);
                }
            }
        }

        if (anyChange) {
            recalculateCascade(version, version.getActualLearningStartDate(), academyBrandId);
        }

        return anyChange;
    }

    void clearDays(CalendarBlock block) {
        for (CalendarDay day : block.getCalendarDays()) {
            day.getScheduledActivities().forEach(activity -> activity.setIsActive(false));
            day.setIsActive(false);
        }
        block.getCalendarDays().clear();
    }

    /**
     * Nạp lại toàn bộ các block môn học theo đề cương Syllabus mới nhất của Topic.
     */
    public void reloadFromTopicSyllabus(CalendarVersion version) {
        if (version == null || version.getCalendarBlocks() == null || version.getCalendarBlocks().isEmpty()) {
            return;
        }

        TrainingClass trainingClass = version.getTrainingClass();
        Long academyBrandId = trainingClass != null && trainingClass.getAcademyBrand() != null
                ? trainingClass.getAcademyBrand().getId() : null;

        for (CalendarBlock block : version.getCalendarBlocks()) {
            if (block.getBlockType() != CalendarBlockType.TOPIC) {
                continue;
            }
            Topic topic = null;
            if (block.getClassTopic() != null) {
                topic = block.getClassTopic().getTopic();
            }
            if (topic == null || topic.getId() == null) {
                continue;
            }

            List<TopicSession> sessions = topicSessionRepository.findByChapter_Topic_IdOrderBySessionNoAsc(topic.getId());
            clearDays(block);

            SlotPattern pattern = block.getSlotPattern();
            LocalDate tempDate = block.getStartDate() != null
                    ? block.getStartDate()
                    : (version.getActualLearningStartDate() != null
                            ? version.getActualLearningStartDate()
                            : (version.getClassStartDate() != null
                                    ? version.getClassStartDate()
                                    : LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"))));
            if (sessions == null || sessions.isEmpty()) {
                CalendarDay defaultDay = CalendarDay.builder()
                        .calendarBlock(block)
                        .dayNo(1)
                        .date(tempDate)
                        .dayOfWeek(tempDate.getDayOfWeek())
                        .name(topic.getName())
                        .isOffDay(false)
                        .isFixedDate(false)
                        .scheduledActivities(new ArrayList<>())
                        .build();

                SlotSection sec = findMatchingSlotSection(pattern, DayOfWeek.MONDAY, 1);
                ScheduledActivity defAct = ScheduledActivity.builder()
                        .calendarDay(defaultDay)
                        .orderNo(1)
                        .name("General Overview & Lectures")
                        .contributionType(ContributionType.LECTURE)
                        .slotSection(sec)
                        .fromTime(sec != null ? sec.getStartTime() : LocalTime.of(8, 30))
                        .toTime(sec != null ? sec.getEndTime() : LocalTime.of(12, 0))
                        .durationMinutes(sec != null && sec.getDurationMinutes() != null ? sec.getDurationMinutes() : 210)
                        .build();
                defaultDay.getScheduledActivities().add(defAct);
                block.getCalendarDays().add(defaultDay);
            } else {
                int dayNo = 1;
                for (TopicSession session : sessions) {
                    CalendarDay day = createDayFromSession(block, session, dayNo++, tempDate, pattern, false);
                    block.getCalendarDays().add(day);
                }
            }
        }

        recalculateCascade(version, version.getActualLearningStartDate(), academyBrandId);
    }

    private List<TopicActivity> combineDayTopicActivities(List<TopicActivity> activities) {
        if (activities == null || activities.size() <= 1) return activities;
        Map<ContributionType, List<TopicActivity>> grouped = new LinkedHashMap<>();
        for (TopicActivity a : activities) {
            ContributionType type = determineContributionType(a.getContent());
            grouped.computeIfAbsent(type, k -> new ArrayList<>()).add(a);
        }
        List<TopicActivity> result = new ArrayList<>();
        int order = 1;
        for (Map.Entry<ContributionType, List<TopicActivity>> entry : grouped.entrySet()) {
            List<TopicActivity> list = entry.getValue();
            if (list.size() == 1) {
                result.add(list.get(0));
            } else {
                int totalDuration = list.stream().mapToInt(a -> a.getDurationMinutes() != null ? a.getDurationMinutes() : 0).sum();
                String combinedContent = list.stream().map(TopicActivity::getContent).filter(Objects::nonNull).collect(Collectors.joining(" + "));
                String combinedNotes = list.stream().map(TopicActivity::getMaterialsNote).filter(Objects::nonNull).collect(Collectors.joining("; "));
                TopicActivity combined = TopicActivity.builder()
                        .orderNo(order++)
                        .content(combinedContent)
                        .durationMinutes(totalDuration > 0 ? totalDuration : 240)
                        .trainingFormat(list.get(0).getTrainingFormat())
                        .materialsNote(combinedNotes.isEmpty() ? null : combinedNotes)
                        .build();
                result.add(combined);
            }
        }
        return result;
    }
}
