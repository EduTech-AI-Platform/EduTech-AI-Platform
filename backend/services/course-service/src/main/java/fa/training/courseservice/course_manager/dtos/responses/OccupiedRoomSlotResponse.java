package fa.training.courseservice.course_manager.dtos.responses;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OccupiedRoomSlotResponse {
    private Long roomId;
    private String roomCode;
    private String roomName;
    private String venue;
    private LocalDate date;
    private Long slotSectionId;
    private LocalTime fromTime;
    private LocalTime toTime;
    private Long classId;
    private String classCode;
    private String className;
    private String activityName;
}

