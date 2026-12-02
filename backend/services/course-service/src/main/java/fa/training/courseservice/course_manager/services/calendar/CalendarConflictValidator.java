package fa.training.courseservice.course_manager.services.calendar;

import fa.training.courseservice.exception.BadRequestException;
import fa.training.courseservice.course_manager.entites.CalendarBlock;
import fa.training.courseservice.course_manager.entites.CalendarDay;
import fa.training.courseservice.course_manager.entites.CalendarVersion;
import fa.training.courseservice.course_manager.entites.ScheduledActivity;
import fa.training.courseservice.course_manager.repositories.ScheduledActivityRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Validator phát hiện các xung đột lịch đào tạo:
 * 1. Chu trình môn tiên quyết (Prerequisite cycle qua thuật toán DFS 3 màu).
 * 2. Xung đột giảng viên / PIC trùng giờ dạy ở lớp Active khác.
 * 3. Xung đột phòng học / Training Room / Venue trùng với lớp Active khác (Hard Block & Preview).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class CalendarConflictValidator {

    private final ScheduledActivityRepository scheduledActivityRepository;

    /**
     * Kiểm tra chu trình môn tiên quyết bằng thuật toán DFS 3 màu:
     * 0 = WHITE (chưa thăm), 1 = GRAY (đang thăm trong nhánh DFS), 2 = BLACK (đã thăm xong).
     */
    public void validatePrerequisiteCycles(List<CalendarBlock> blocks) {
        if (blocks == null || blocks.isEmpty()) return;

        Map<Long, CalendarBlock> blockMap = new HashMap<>();
        Map<Long, Long> adj = new HashMap<>();

        for (CalendarBlock b : blocks) {
            Long bId = b.getId();
            if (bId != null) {
                blockMap.put(bId, b);
                if (b.getPrerequisiteBlock() != null && b.getPrerequisiteBlock().getId() != null) {
                    adj.put(bId, b.getPrerequisiteBlock().getId());
                }
            }
        }

        Map<Long, Integer> color = new HashMap<>();
        for (Long id : blockMap.keySet()) {
            color.put(id, 0); // 0 = WHITE
        }

        List<Long> path = new ArrayList<>();
        for (Long id : blockMap.keySet()) {
            if (color.get(id) == 0) {
                if (dfsCheckCycle(id, adj, color, path, blockMap)) {
                    // Build cycle report string
                    StringBuilder sb = new StringBuilder("Circular prerequisite detected: ");
                    for (int i = 0; i < path.size(); i++) {
                        CalendarBlock cb = blockMap.get(path.get(i));
                        String title = cb != null ? cb.getTitle() : ("Block#" + path.get(i));
                        sb.append(title);
                        if (i < path.size() - 1) sb.append(" -> ");
                    }
                    log.error("Prerequisite cycle detected: {}", sb);
                    throw new BadRequestException(sb.toString());
                }
            }
        }
    }

    private boolean dfsCheckCycle(Long u, Map<Long, Long> adj, Map<Long, Integer> color,
                                  List<Long> path, Map<Long, CalendarBlock> blockMap) {
        color.put(u, 1); // 1 = GRAY
        path.add(u);

        Long v = adj.get(u);
        if (v != null && blockMap.containsKey(v)) {
            if (color.get(v) == 1) { // Gặp đỉnh Gray -> có chu trình!
                path.add(v);
                return true;
            }
            if (color.get(v) == 0) {
                if (dfsCheckCycle(v, adj, color, path, blockMap)) {
                    return true;
                }
            }
        }

        path.remove(path.size() - 1);
        color.put(u, 2); // 2 = BLACK
        return false;
    }

    /**
     * Chặn cứng (Hard Block) nếu phát hiện phòng học (Room/Venue) bị trùng với lớp ACTIVE khác
     * hoặc trùng trong nội bộ các hoạt động của phiên bản đang lưu.
     */
    public void validateRoomConflicts(CalendarVersion version) {
        if (version == null || version.getCalendarBlocks() == null) return;

        Long currentClassId = version.getTrainingClass() != null ? version.getTrainingClass().getId() : -1L;
        Set<String> checkedRoomDateKeys = new HashSet<>();
        List<ScheduledActivity> allActivitiesInVersion = new ArrayList<>();

        for (CalendarBlock block : version.getCalendarBlocks()) {
            if (block.getCalendarDays() == null) continue;
            for (CalendarDay day : block.getCalendarDays()) {
                LocalDate date = day.getLearningDate();
                if (date == null || Boolean.TRUE.equals(day.getIsOffDay())) continue;

                if (day.getScheduledActivities() == null) continue;
                for (ScheduledActivity act : day.getScheduledActivities()) {
                    Long roomId = act.getTrainingRoom() != null ? act.getTrainingRoom().getId() : null;
                    String venue = act.getVenue() != null && !act.getVenue().trim().isEmpty() ? act.getVenue().trim() : null;
                    String roomDisplayName = act.getTrainingRoom() != null && act.getTrainingRoom().getName() != null
                            ? act.getTrainingRoom().getName()
                            : (venue != null ? venue : null);

                    if (roomId == null && venue == null) continue;

                    // 1. Kiểm tra xung đột với các lớp ACTIVE khác
                    String deduplicateKey = (roomId != null ? "R_" + roomId : "V_" + venue.toLowerCase()) + "_" + date;
                    if (!checkedRoomDateKeys.contains(deduplicateKey)) {
                        checkedRoomDateKeys.add(deduplicateKey);
                        Set<ScheduledActivity> conflicts = new HashSet<>();
                        if (roomId != null) {
                            conflicts.addAll(scheduledActivityRepository.findActiveConflictsForRoomId(currentClassId, roomId, date));
                        }
                        if (venue != null) {
                            conflicts.addAll(scheduledActivityRepository.findActiveConflictsForVenue(currentClassId, venue, date));
                        }

                        for (ScheduledActivity cAct : conflicts) {
                            if (isTimeOverlapping(act, cAct)) {
                                String cClassCode = (cAct.getCalendarDay() != null &&
                                        cAct.getCalendarDay().getCalendarBlock() != null &&
                                        cAct.getCalendarDay().getCalendarBlock().getCalendarVersion() != null &&
                                        cAct.getCalendarDay().getCalendarBlock().getCalendarVersion().getTrainingClass() != null)
                                        ? cAct.getCalendarDay().getCalendarBlock().getCalendarVersion().getTrainingClass().getCode()
                                        : "Unknown Class";

                                String roomName = roomDisplayName != null ? roomDisplayName : (cAct.getVenue() != null ? cAct.getVenue() : "Room");
                                String errorMsg = String.format("Trùng phòng học: Phòng '%s' đã được xếp cho lớp '%s' vào ngày %s (Ca/Thời gian: %s). Vui lòng chọn phòng khác.",
                                        roomName, cClassCode, date, formatActivityTime(cAct));
                                log.error("Room conflict detected: {}", errorMsg);
                                throw new BadRequestException(errorMsg);
                            }
                        }
                    }

                    // 2. Kiểm tra xung đột nội bộ trong cùng 1 ngày của phiên bản này
                    for (ScheduledActivity existing : allActivitiesInVersion) {
                        LocalDate existingDate = existing.getCalendarDay() != null ? existing.getCalendarDay().getLearningDate() : null;
                        if (date.equals(existingDate) && isSameRoom(act, existing) && isTimeOverlapping(act, existing)) {
                            String roomName = roomDisplayName != null ? roomDisplayName : "Room";
                            String errorMsg = String.format("Nội bộ lớp bị trùng phòng: Phòng '%s' bị xếp cho 2 hoạt động trùng thời gian vào ngày %s ('%s' và '%s').",
                                    roomName, date, act.getName(), existing.getName());
                            log.error("Internal room conflict detected: {}", errorMsg);
                            throw new BadRequestException(errorMsg);
                        }
                    }
                    allActivitiesInVersion.add(act);
                }
            }
        }
    }

    /**
     * Quét xung đột giảng viên (Trainer/PIC) và phòng học (Venue/Room) so với các Calendar ACTIVE khác.
     * Trả về danh sách cảnh báo chi tiết (dùng cho Activation Preview).
     */
    public List<String> checkConflicts(CalendarVersion version) {
        List<String> warnings = new ArrayList<>();
        if (version == null || version.getCalendarBlocks() == null) return warnings;

        Long currentClassId = version.getTrainingClass() != null ? version.getTrainingClass().getId() : -1L;
        Set<String> checkedPicDateKeys = new HashSet<>();
        Set<String> checkedRoomDateKeys = new HashSet<>();

        for (CalendarBlock block : version.getCalendarBlocks()) {
            if (block.getCalendarDays() == null) continue;
            for (CalendarDay day : block.getCalendarDays()) {
                LocalDate date = day.getLearningDate();
                if (date == null || Boolean.TRUE.equals(day.getIsOffDay())) continue;

                if (day.getScheduledActivities() == null) continue;
                for (ScheduledActivity act : day.getScheduledActivities()) {
                    // 1. Kiểm tra PIC
                    if (act.getPicId() != null) {
                        Long picId = act.getPicId();
                        String key = picId + "_" + date;
                        if (!checkedPicDateKeys.contains(key)) {
                            checkedPicDateKeys.add(key);
                            List<ScheduledActivity> conflicts = scheduledActivityRepository
                                    .findActiveConflictsForPic(currentClassId, picId, date);
                            for (ScheduledActivity cAct : conflicts) {
                                if (isTimeOverlapping(act, cAct)) {
                                    String cClassCode = (cAct.getCalendarDay() != null &&
                                            cAct.getCalendarDay().getCalendarBlock() != null &&
                                            cAct.getCalendarDay().getCalendarBlock().getCalendarVersion() != null &&
                                            cAct.getCalendarDay().getCalendarBlock().getCalendarVersion().getTrainingClass() != null)
                                            ? cAct.getCalendarDay().getCalendarBlock().getCalendarVersion().getTrainingClass().getCode()
                                            : "another class";
                                    String trainerName = act.getPicName() != null && !act.getPicName().isBlank()
                                            ? act.getPicName()
                                            : (act.getPicCode() != null ? act.getPicCode() : String.valueOf(picId));
                                    warnings.add(String.format("Trainer '%s' has a scheduling conflict with class '%s' on %s (Section/Time: %s)",
                                            trainerName, cClassCode, date, formatActivityTime(cAct)));
                                }
                            }
                        }
                    }

                    // 2. Check Venue & Training Room
                    Long roomId = act.getTrainingRoom() != null ? act.getTrainingRoom().getId() : null;
                    String venue = act.getVenue() != null && !act.getVenue().trim().isEmpty() ? act.getVenue().trim() : null;
                    String roomDisplayName = act.getTrainingRoom() != null && act.getTrainingRoom().getName() != null
                            ? act.getTrainingRoom().getName()
                            : (venue != null ? venue : null);

                    if (roomId != null || venue != null) {
                        String key = (roomId != null ? "R_" + roomId : "V_" + venue.toLowerCase()) + "_" + date;
                        if (!checkedRoomDateKeys.contains(key)) {
                            checkedRoomDateKeys.add(key);
                            Set<ScheduledActivity> conflicts = new HashSet<>();
                            if (roomId != null) {
                                conflicts.addAll(scheduledActivityRepository.findActiveConflictsForRoomId(currentClassId, roomId, date));
                            }
                            if (venue != null) {
                                conflicts.addAll(scheduledActivityRepository.findActiveConflictsForVenue(currentClassId, venue, date));
                            }
                            for (ScheduledActivity cAct : conflicts) {
                                if (isTimeOverlapping(act, cAct)) {
                                    String cClassCode = (cAct.getCalendarDay() != null &&
                                            cAct.getCalendarDay().getCalendarBlock() != null &&
                                            cAct.getCalendarDay().getCalendarBlock().getCalendarVersion() != null &&
                                            cAct.getCalendarDay().getCalendarBlock().getCalendarVersion().getTrainingClass() != null)
                                            ? cAct.getCalendarDay().getCalendarBlock().getCalendarVersion().getTrainingClass().getCode()
                                            : "another class";
                                    String roomName = roomDisplayName != null ? roomDisplayName : (cAct.getVenue() != null ? cAct.getVenue() : "Room");
                                    warnings.add(String.format("Venue/Room '%s' is already booked for class '%s' on %s (Section/Time: %s)",
                                            roomName, cClassCode, date, formatActivityTime(cAct)));
                                }
                            }
                        }
                    }
                }
            }
        }

        return warnings;
    }

    private boolean isSameRoom(ScheduledActivity a1, ScheduledActivity a2) {
        Long r1 = a1.getTrainingRoom() != null ? a1.getTrainingRoom().getId() : null;
        Long r2 = a2.getTrainingRoom() != null ? a2.getTrainingRoom().getId() : null;
        if (r1 != null && r2 != null) {
            return r1.equals(r2);
        }
        String v1 = a1.getVenue() != null ? a1.getVenue().trim().toLowerCase() : null;
        String v2 = a2.getVenue() != null ? a2.getVenue().trim().toLowerCase() : null;
        return v1 != null && v1.equals(v2);
    }

    private boolean isTimeOverlapping(ScheduledActivity a1, ScheduledActivity a2) {
        // 1. Nếu cùng slot section
        if (a1.getSlotSection() != null && a2.getSlotSection() != null) {
            if (a1.getSlotSection().getId().equals(a2.getSlotSection().getId())) {
                return true;
            }
        }
        // 2. Lấy giờ bắt đầu/kết thúc (ưu tiên fromTime/toTime của activity, nếu null fallback về slotSection)
        LocalTime start1 = a1.getFromTime() != null ? a1.getFromTime() : (a1.getSlotSection() != null ? a1.getSlotSection().getStartTime() : null);
        LocalTime end1 = a1.getToTime() != null ? a1.getToTime() : (a1.getSlotSection() != null ? a1.getSlotSection().getEndTime() : null);
        LocalTime start2 = a2.getFromTime() != null ? a2.getFromTime() : (a2.getSlotSection() != null ? a2.getSlotSection().getStartTime() : null);
        LocalTime end2 = a2.getToTime() != null ? a2.getToTime() : (a2.getSlotSection() != null ? a2.getSlotSection().getEndTime() : null);

        if (start1 != null && end1 != null && start2 != null && end2 != null) {
            return start1.isBefore(end2) && start2.isBefore(end1);
        }

        // Mặc định nếu cùng ca section
        return a1.getSlotSection() != null && a2.getSlotSection() != null && a1.getSlotSection().getId().equals(a2.getSlotSection().getId());
    }

    private String formatActivityTime(ScheduledActivity act) {
        if (act.getFromTime() != null && act.getToTime() != null) {
            return act.getFromTime() + " - " + act.getToTime();
        }
        if (act.getSlotSection() != null) {
            return "Ca " + act.getSlotSection().getSectionNo() + " (" + act.getSlotSection().getStartTime() + " - " + act.getSlotSection().getEndTime() + ")";
        }
        return "N/A";
    }
}
