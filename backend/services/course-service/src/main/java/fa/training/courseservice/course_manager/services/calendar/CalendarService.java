package fa.training.courseservice.course_manager.services.calendar;

import fa.training.courseservice.course_manager.dtos.requests.CalendarActivateRequest;
import fa.training.courseservice.course_manager.dtos.requests.CalendarRecalculatePreviewRequest;
import fa.training.courseservice.course_manager.dtos.requests.CalendarSaveAsNewRequest;
import fa.training.courseservice.course_manager.dtos.requests.CalendarSaveDraftRequest;
import fa.training.courseservice.course_manager.dtos.responses.CalendarActivationPreviewResponse;
import fa.training.courseservice.course_manager.dtos.responses.CalendarBlockResponse;
import fa.training.courseservice.course_manager.dtos.responses.CalendarDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.CalendarOverviewChartResponse;
import fa.training.courseservice.course_manager.dtos.responses.CalendarVersionSummaryResponse;
import fa.training.courseservice.course_manager.dtos.responses.OccupiedTrainerSlotResponse;
import fa.training.courseservice.course_manager.dtos.responses.OccupiedRoomSlotResponse;
import fa.training.courseservice.course_manager.dtos.responses.StudentScheduleResponses.Classes;
import fa.training.courseservice.course_manager.dtos.responses.StudentScheduleResponses.Next;
import fa.training.courseservice.course_manager.dtos.responses.StudentScheduleResponses.Schedule;

import java.time.LocalDate;
import java.util.List;

public interface CalendarService {

    /** Published classes and activities belonging to the authenticated user's enrollment. */
    Classes getStudentClasses(Long userId);

    Schedule getStudentSchedule(Long userId, LocalDate from, LocalDate to, Long classId);

    Next getNextStudentSession(Long userId, Long classId);


    /**
     * Lấy danh sách các phiên bản Calendar của một lớp đào tạo (S039).
     */
    List<CalendarVersionSummaryResponse> getVersionsByClass(Long classId);

    /**
     * Lấy chi tiết phiên bản Calendar (các block, ngày, hoạt động) (S044, S045, S046).
     */
    CalendarDetailResponse getCalendarDetail(Long versionId);

    /**
     * Tự động khởi tạo phiên bản lịch Draft 1.0 ban đầu cho lớp.
     */
    CalendarDetailResponse generateInitialCalendar(Long classId);

    /**
     * Xem trước kết quả tính toán lại khi người dùng điều chỉnh trên UI Adjust (S050) mà chưa lưu DB.
     */
    CalendarDetailResponse previewRecalculate(Long versionId, CalendarRecalculatePreviewRequest request);

    /**
     * Save changes overwriting current DRAFT version ("Save changes" button).
     */
    CalendarDetailResponse saveDraft(Long versionId, CalendarSaveDraftRequest request);

    /**
     * Create a new version from current version with change reason ("Save as New Version" S046).
     */
    CalendarDetailResponse saveAsNewVersion(Long versionId, CalendarSaveAsNewRequest request);

    /**
     * Preview calendar activation information (2-step Wizard: Proposed milestones & trainee impact summary).
     */
    CalendarActivationPreviewResponse getActivationPreview(Long draftId);

    /**
     * Kích hoạt phiên bản Calendar: chuyển bản DRAFT thành ACTIVE, bản ACTIVE cũ thành INACTIVE (S054, S055, S056).
     */
    CalendarDetailResponse activateCalendar(Long versionId, CalendarActivateRequest request);

    /**
     * Lấy dữ liệu biểu đồ Gantt / Overview cho Modal tổng quan (S041).
     */
    CalendarOverviewChartResponse getOverviewChart(Long versionId);

    /**
     * Xuất lịch ra định dạng file CSV/Excel (standard hoặc detailed) (S042, S043).
     */
    byte[] exportCalendar(Long versionId, String type);

    /**
     * Dựng mẫu Block từ Topic (cho tính năng Add topic with syllabus).
     */
    CalendarBlockResponse getTopicBlockTemplate(Long topicId, Long slotPatternId, boolean combine);

    /**
     * Nạp lại toàn bộ các block môn học từ đề cương Topic mới nhất.
     */
    CalendarDetailResponse reloadFromTopicSyllabus(Long versionId);

    /**
     * Lấy danh sách các slot phòng học (Venue/Room) đã bị chiếm bởi các lớp ACTIVE khác.
     */
    List<OccupiedRoomSlotResponse> getOccupiedRooms(Long versionId);

    /**
     * Lấy danh sách các slot giảng viên (PIC/Trainer) đã bị chiếm bởi các lớp ACTIVE khác.
     */
    List<OccupiedTrainerSlotResponse> getOccupiedTrainers(Long versionId);
}
