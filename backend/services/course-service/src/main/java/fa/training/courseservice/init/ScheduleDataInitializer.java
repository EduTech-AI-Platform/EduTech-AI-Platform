package fa.training.courseservice.init;

import fa.training.courseservice.course_manager.entites.AcademyBrand;
import fa.training.courseservice.course_manager.entites.Holiday;
import fa.training.courseservice.course_manager.entites.SlotPattern;
import fa.training.courseservice.course_manager.entites.SlotSection;
import fa.training.courseservice.course_manager.repositories.AcademyBrandRepository;
import fa.training.courseservice.course_manager.repositories.HolidayRepository;
import fa.training.courseservice.course_manager.repositories.SlotPatternRepository;
import fa.training.courseservice.course_manager.repositories.SlotSectionRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/**
 * Nạp dữ liệu mẫu ban đầu cho SlotPattern, SlotSection và Holiday.
 * Chạy sau AcademyBrandDataInitializer (@Order(13)).
 */
@Slf4j
@Order(20)
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ScheduleDataInitializer implements CommandLineRunner {

    SlotPatternRepository slotPatternRepository;
    SlotSectionRepository slotSectionRepository;
    HolidayRepository     holidayRepository;
    AcademyBrandRepository academyBrandRepository;

    @Override
    @Transactional
    public void run(String... args) {
        seedSlotPatterns();
        seedHolidays();
        log.info("Schedule seed data initialised.");
    }

    // =========================================================================
    // Slot Patterns
    // =========================================================================

    private void seedSlotPatterns() {
        if (slotPatternRepository.count() > 0) return;
        List<DayOfWeek> weekdays = List.of(
                DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY,
                DayOfWeek.THURSDAY, DayOfWeek.FRIDAY);

        // 1. Full Time 2,3,4,5,6  (T2-T6 | sáng 08:00-12:00 | chiều 13:00-17:00)
        SlotPattern fullTime = upsertPattern("FULL_TIME_MON_FRI", "Full Time 2,3,4,5,6");
        for (DayOfWeek day : weekdays) {
            upsertSection(fullTime, day, 1, LocalTime.of(8,  0), LocalTime.of(12, 0));
            upsertSection(fullTime, day, 2, LocalTime.of(13, 0), LocalTime.of(17, 0));
        }

        // 2. Part Time Saturday  (T7 | sáng + chiều)
        SlotPattern partTimeSat = upsertPattern("PART_TIME_SAT", "Part Time Saturday");
        upsertSection(partTimeSat, DayOfWeek.SATURDAY, 1, LocalTime.of(8,  0), LocalTime.of(12, 0));
        upsertSection(partTimeSat, DayOfWeek.SATURDAY, 2, LocalTime.of(13, 0), LocalTime.of(17, 0));

        // 3. Part Time 2,3,4,5,6 Morning  (T2-T6 | sáng 08:00-12:00)
        SlotPattern partTimeMorning = upsertPattern("PART_TIME_MON_FRI_MORNING", "Part Time 2,3,4,5,6_Morning");
        for (DayOfWeek day : weekdays) {
            upsertSection(partTimeMorning, day, 1, LocalTime.of(8, 0), LocalTime.of(12, 0));
        }

        // 4. Mixed sáng 2,3,4,5,6 – chiều 3,5
        SlotPattern mixed = upsertPattern("MIXED_MORNING_MON_FRI_AFTERNOON_TUE_THU",
                "Mixed sáng 2,3,4,5,6- chiều 3,5");
        for (DayOfWeek day : weekdays) {
            upsertSection(mixed, day, 1, LocalTime.of(8, 0), LocalTime.of(12, 0));
        }
        upsertSection(mixed, DayOfWeek.TUESDAY,  2, LocalTime.of(13, 0), LocalTime.of(17, 0));
        upsertSection(mixed, DayOfWeek.THURSDAY, 2, LocalTime.of(13, 0), LocalTime.of(17, 0));

        // 5. FWF tối 2,4,6  (T2, T4, T6 | tối 18:00-21:00)
        SlotPattern fwfEvenEve = upsertPattern("FWF_EVENING_MON_WED_FRI", "FWF tối 2,4,6");
        upsertSection(fwfEvenEve, DayOfWeek.MONDAY,    1, LocalTime.of(18, 0), LocalTime.of(21, 0));
        upsertSection(fwfEvenEve, DayOfWeek.WEDNESDAY, 1, LocalTime.of(18, 0), LocalTime.of(21, 0));
        upsertSection(fwfEvenEve, DayOfWeek.FRIDAY,    1, LocalTime.of(18, 0), LocalTime.of(21, 0));

        // 6. FWF tối 3,5,7  (T3, T5, T7 | tối 18:00-21:00)
        SlotPattern fwfOddEve = upsertPattern("FWF_EVENING_TUE_THU_SAT", "FWF tối 3,5,7");
        upsertSection(fwfOddEve, DayOfWeek.TUESDAY,  1, LocalTime.of(18, 0), LocalTime.of(21, 0));
        upsertSection(fwfOddEve, DayOfWeek.THURSDAY, 1, LocalTime.of(18, 0), LocalTime.of(21, 0));
        upsertSection(fwfOddEve, DayOfWeek.SATURDAY, 1, LocalTime.of(18, 0), LocalTime.of(21, 0));
    }

    // =========================================================================
    // Holidays
    // =========================================================================

    private void seedHolidays() {
        if (holidayRepository.count() > 0) return;
    // ===== Tết Dương lịch 2027 (thứ Sáu) – nghỉ toàn hệ thống (brand = null) =====
    upsertHoliday(LocalDate.of(2027, 1, 1), "Tết Dương Lịch", null);

    // ===== Tết Nguyên Đán Đinh Mùi 2027: 04/02 -> 10/02 (28 Tết -> mùng 5) =====
    upsertHoliday(LocalDate.of(2027, 2, 4),  "Tết Nguyên Đán 2027", null); // 28 tháng Chạp
    upsertHoliday(LocalDate.of(2027, 2, 5),  "Tết Nguyên Đán 2027", null); // 29 Tết (giao thừa)
    upsertHoliday(LocalDate.of(2027, 2, 6),  "Tết Nguyên Đán 2027", null); // Mùng 1
    upsertHoliday(LocalDate.of(2027, 2, 7),  "Tết Nguyên Đán 2027", null); // Mùng 2
    upsertHoliday(LocalDate.of(2027, 2, 8),  "Tết Nguyên Đán 2027", null); // Mùng 3
    upsertHoliday(LocalDate.of(2027, 2, 9),  "Tết Nguyên Đán 2027", null); // Mùng 4
    upsertHoliday(LocalDate.of(2027, 2, 10), "Tết Nguyên Đán 2027", null); // Mùng 5

    // ===== Giỗ Tổ Hùng Vương (10/3 Âm lịch = thứ Sáu 16/04/2027) =====
    upsertHoliday(LocalDate.of(2027, 4, 16), "Giỗ Tổ Hùng Vương", null);

    // ===== Giải phóng miền Nam + Quốc tế Lao động =====
    upsertHoliday(LocalDate.of(2027, 4, 30), "Ngày Giải Phóng Miền Nam", null); // thứ Sáu
    upsertHoliday(LocalDate.of(2027, 5, 1),  "Quốc Tế Lao Động", null);         // thứ Bảy
    upsertHoliday(LocalDate.of(2027, 5, 3),  "Nghỉ bù Quốc Tế Lao Động", null); // thứ Hai (nghỉ bù)

    // ===== Quốc khánh: 02/09 + 1 ngày liền kề (03/09) =====
    upsertHoliday(LocalDate.of(2027, 9, 2),  "Quốc Khánh", null);               // thứ Năm
    upsertHoliday(LocalDate.of(2027, 9, 3),  "Quốc Khánh (nghỉ liền kề)", null); // thứ Sáu

    // ===== Ngày Văn hóa Việt Nam (24/11/2027, thứ Tư) =====
    upsertHoliday(LocalDate.of(2027, 11, 24), "Ngày Văn Hóa Việt Nam", null);
    }

    // =========================================================================
    // Helpers
    // =========================================================================

    private SlotPattern upsertPattern(String code, String name) {
        return slotPatternRepository.findByCode(code).orElseGet(() -> {
            SlotPattern p = SlotPattern.builder()
                    .code(code)
                    .name(name)
                    .isActive(true)
                    .build();
            SlotPattern saved = slotPatternRepository.save(p);
            log.info("Created SlotPattern: [{}] {}", code, name);
            return saved;
        });
    }

    private void upsertSection(SlotPattern pattern, DayOfWeek day, int sectionNo,
                                LocalTime start, LocalTime end) {
        slotSectionRepository
                .findBySlotPatternIdAndDayOfWeekAndSectionNo(pattern.getId(), day, sectionNo)
                .orElseGet(() -> {
                    SlotSection s = SlotSection.builder()
                            .slotPattern(pattern)
                            .dayOfWeek(day)
                            .sectionNo(sectionNo)
                            .startTime(start)
                            .endTime(end)
                            .isActive(true)
                            .build();
                    return slotSectionRepository.save(s);
                });
    }

    private void upsertHoliday(LocalDate date, String name, String brandCode) {
        AcademyBrand brand = brandCode != null
                ? academyBrandRepository.findByCode(brandCode).orElse(null)
                : null;
        Long brandId = brand != null ? brand.getId() : null;

        boolean exists = brandId != null
                ? holidayRepository.findByDateAndAcademyBrandId(date, brandId).isPresent()
                : holidayRepository.findByDateAndAcademyBrandIsNull(date).isPresent();

        if (!exists) {
            Holiday h = Holiday.builder()
                    .date(date)
                    .name(name)
                    .academyBrand(brand)
                    .isActive(true)
                    .build();
            holidayRepository.save(h);
            log.info("Created Holiday: {} – {}", date, name);
        }
    }
}
