package fa.training.courseservice.course_manager.services.calendar;

import org.springframework.data.domain.AuditorAware;
import org.springframework.security.authentication.BadCredentialsException;
import fa.training.courseservice.course_manager.services.class_activity.ClassActivityService;
import fa.training.courseservice.course_manager.enums.ClassActivityAction;
import fa.training.courseservice.course_manager.dtos.requests.CalendarActivateRequest;
import fa.training.courseservice.course_manager.dtos.requests.CalendarBlockUpdateRequest;
import fa.training.courseservice.course_manager.dtos.requests.CalendarDayUpdateRequest;
import fa.training.courseservice.course_manager.dtos.requests.CalendarRecalculatePreviewRequest;
import fa.training.courseservice.course_manager.dtos.requests.CalendarSaveAsNewRequest;
import fa.training.courseservice.course_manager.dtos.requests.CalendarSaveDraftRequest;
import fa.training.courseservice.course_manager.dtos.requests.ScheduledActivityUpdateRequest;
import fa.training.courseservice.course_manager.dtos.responses.CalendarBlockResponse;
import fa.training.courseservice.course_manager.dtos.responses.CalendarDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.CalendarOverviewChartResponse;
import fa.training.courseservice.course_manager.dtos.responses.CalendarVersionSummaryResponse;
import fa.training.courseservice.course_manager.dtos.responses.OccupiedRoomSlotResponse;
import fa.training.courseservice.course_manager.dtos.responses.OccupiedTrainerSlotResponse;
import fa.training.courseservice.course_manager.dtos.responses.StudentScheduleResponses.ClassOption;
import fa.training.courseservice.course_manager.dtos.responses.StudentScheduleResponses.Classes;
import fa.training.courseservice.course_manager.dtos.responses.StudentScheduleResponses.Item;
import fa.training.courseservice.course_manager.dtos.responses.StudentScheduleResponses.Next;
import fa.training.courseservice.course_manager.dtos.responses.StudentScheduleResponses.Schedule;
import fa.training.courseservice.course_manager.enums.StudentScheduleStatus;
import fa.training.courseservice.course_manager.entites.CalendarBlock;
import fa.training.courseservice.course_manager.entites.CalendarDay;
import fa.training.courseservice.course_manager.entites.CalendarVersion;
import fa.training.courseservice.course_manager.entites.ClassTopic;
import fa.training.courseservice.course_manager.entites.Enrollment;
import fa.training.courseservice.course_manager.entites.ScheduledActivity;
import fa.training.courseservice.course_manager.entites.SlotPattern;
import fa.training.courseservice.course_manager.entites.SlotSection;
import fa.training.courseservice.course_manager.entites.TrainingClass;
import fa.training.courseservice.course_manager.entites.TrainingFormat;
import fa.training.courseservice.course_manager.entites.TrainingRoom;
import fa.training.courseservice.course_manager.enums.CalendarBlockType;
import fa.training.courseservice.course_manager.enums.CalendarStatus;
import fa.training.courseservice.course_manager.dtos.responses.CalendarActivationPreviewResponse;
import fa.training.courseservice.course_manager.dtos.responses.ClassMilestoneResponse;
import fa.training.courseservice.course_manager.entites.CalendarActivationHistory;
import fa.training.courseservice.course_manager.entites.ClassMilestone;
import fa.training.courseservice.course_manager.enums.ClassStatus;
import fa.training.courseservice.course_manager.enums.EnrollmentStatus;
import fa.training.courseservice.course_manager.mapper.CalendarMapper;
import fa.training.courseservice.course_manager.repositories.CalendarActivationHistoryRepository;
import fa.training.courseservice.course_manager.repositories.CalendarBlockRepository;
import fa.training.courseservice.course_manager.repositories.CalendarVersionRepository;
import fa.training.courseservice.course_manager.repositories.ClassTopicRepository;
import fa.training.courseservice.course_manager.repositories.ClassStaffRepository;
import fa.training.courseservice.course_manager.repositories.EnrollmentRepository;
import fa.training.courseservice.course_manager.repositories.ScheduledActivityRepository;
import fa.training.courseservice.course_manager.repositories.SlotPatternRepository;
import fa.training.courseservice.course_manager.repositories.SlotSectionRepository;
import fa.training.courseservice.course_manager.repositories.TrainingClassRepository;
import fa.training.courseservice.course_manager.repositories.TrainingFormatRepository;
import fa.training.courseservice.course_manager.repositories.TrainingRoomRepository;
import fa.training.courseservice.course_manager.services.milestone.MilestoneSyncService;
import fa.training.courseservice.exception.BadRequestException;
import fa.training.courseservice.exception.ResourceNotFoundException;
import fa.training.courseservice.usermanagement.integration.UserDirectoryClient;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.experimental.NonFinal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.LinkedHashMap;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class CalendarServiceImpl implements CalendarService {

    CalendarVersionRepository calendarVersionRepository;
    CalendarBlockRepository calendarBlockRepository;
    TrainingClassRepository trainingClassRepository;
    SlotPatternRepository slotPatternRepository;
    SlotSectionRepository slotSectionRepository;
    ClassTopicRepository classTopicRepository;
    TrainingFormatRepository trainingFormatRepository;
    TrainingRoomRepository trainingRoomRepository;
    UserDirectoryClient userDirectoryClient;
    CalendarSchedulerService calendarSchedulerService;
    CalendarMapper calendarMapper;
    MilestoneSyncService milestoneSyncService;
    CalendarConflictValidator calendarConflictValidator;
    CalendarActivationHistoryRepository calendarActivationHistoryRepository;
    EnrollmentRepository enrollmentRepository;
    ScheduledActivityRepository scheduledActivityRepository;
    ClassStaffRepository classStaffRepository;
    ClassActivityService classActivityService;
    AuditorAware<Long> auditorProvider;

    @NonFinal
    Clock studentScheduleClock = Clock.system(ZoneId.of("Asia/Ho_Chi_Minh"));

    @Override
    @Transactional(readOnly = true)
    public Classes getStudentClasses(Long userId) {
        var membership = scheduleMembership(userId, null);
        var calendars = scheduleCalendars(membership.classes());
        return new Classes(membership.classes().isEmpty() ? StudentScheduleStatus.NO_ELIGIBLE_CLASSES : StudentScheduleStatus.READY,
                scheduleClassOptions(membership.classes(), calendars));
    }

    @Override
    @Transactional(readOnly = true)
    public Schedule getStudentSchedule(Long userId, LocalDate from, LocalDate to, Long classId) {
        if (from == null || to == null || from.isAfter(to) || ChronoUnit.DAYS.between(from, to) >= 31) {
            throw new BadRequestException("Choose a valid date range of at most 31 days.");
        }
        var membership = scheduleMembership(userId, classId);
        var calendars = scheduleCalendars(membership.classes());
        var activities = personalActivities(userId, membership, calendars, from, to);
        return new Schedule(membership.classes().isEmpty() ? StudentScheduleStatus.NO_ELIGIBLE_CLASSES : StudentScheduleStatus.READY,
                scheduleClassOptions(membership.classes(), calendars), mapStudentScheduleItems(activities));
    }

    @Override
    @Transactional(readOnly = true)
    public Next getNextStudentSession(Long userId, Long classId) {
        var membership = scheduleMembership(userId, classId);
        var calendars = scheduleCalendars(membership.classes());
        var now = LocalDateTime.now(studentScheduleClock);
        var activities = personalActivities(userId, membership, calendars, now.toLocalDate(), null);
        for (var activity : activities) {
            var start = activity.getFromTime();
            var end = activity.getToTime();
            if (start != null && end != null && end.isAfter(start)
                    && (activity.getCalendarDay().getDate().isAfter(now.toLocalDate())
                        || end.isAfter(now.toLocalTime()))) {
                return new Next(mapStudentScheduleItems(List.of(activity)).getFirst());
            }
        }
        return new Next(null);
    }

    private record ScheduleMembership(List<Enrollment> enrollments, List<TrainingClass> classes, Set<Long> staffClassIds) {}

    private ScheduleMembership scheduleMembership(Long userId, Long classId) {
        var staffClasses = classStaffRepository.findScheduleClassesByUserId(userId);
        var staffClassIds = staffClasses.stream().map(TrainingClass::getId).collect(Collectors.toSet());
        var traineeOpt = userDirectoryClient.findTraineeByUserId(userId)
                .filter(trainee -> Boolean.TRUE.equals(trainee.isActive()));
        List<Enrollment> enrollments = traineeOpt.isPresent()
                ? enrollmentRepository.findByTraineeIdAndStatusAndIsActiveTrue(traineeOpt.get().id(), EnrollmentStatus.ACTIVE).stream()
                    .filter(enrollment -> Boolean.TRUE.equals(enrollment.getTrainingClass().getIsActive())).toList()
                : List.of();
        Map<Long, TrainingClass> classes = new LinkedHashMap<>();
        enrollments.forEach(enrollment -> classes.put(enrollment.getTrainingClass().getId(), enrollment.getTrainingClass()));
        staffClasses.forEach(trainingClass -> classes.put(trainingClass.getId(), trainingClass));
        if (classId != null && !classes.containsKey(classId)) {
            throw new ResourceNotFoundException("Training class not found");
        }
        var selectedClasses = classes.values().stream()
                .filter(trainingClass -> classId == null || trainingClass.getId().equals(classId))
                .sorted(Comparator.comparing(TrainingClass::getCode).thenComparing(TrainingClass::getId)).toList();
        return new ScheduleMembership(enrollments, selectedClasses, staffClassIds);
    }

    private List<CalendarVersion> scheduleCalendars(List<TrainingClass> classes) {
        if (classes.isEmpty()) return List.of();
        var classIds = classes.stream().map(TrainingClass::getId).toList();
        return calendarVersionRepository.findByTrainingClassIdInAndStatusAndIsActiveTrue(classIds, CalendarStatus.ACTIVE);
    }

    private List<ClassOption> scheduleClassOptions(List<TrainingClass> classes, List<CalendarVersion> calendars) {
        var publishedClassIds = calendars.stream().map(calendar -> calendar.getTrainingClass().getId())
                .collect(Collectors.toSet());
        return classes.stream().map(trainingClass -> new ClassOption(trainingClass.getId(), trainingClass.getCode(), trainingClass.getName(),
                publishedClassIds.contains(trainingClass.getId()))).toList();
    }

    private List<ScheduledActivity> personalActivities(Long userId, ScheduleMembership membership, List<CalendarVersion> calendars,
                                                     LocalDate from, LocalDate to) {
        if (calendars.isEmpty()) return List.of();
        var versionIds = calendars.stream().map(CalendarVersion::getId).toList();
        var activities = to == null
                ? scheduledActivityRepository.findUpcomingCalendarActivities(versionIds, from)
                : scheduledActivityRepository.findCalendarActivities(versionIds, from, to);
        var blockIds = activities.stream().map(activity -> activity.getCalendarDay().getCalendarBlock().getId()).distinct().toList();
        Set<Long> assignedBlockIds = blockIds.isEmpty() || membership.staffClassIds().isEmpty() ? Set.of()
                : Set.copyOf(calendarBlockRepository.findAssignedBlockIds(blockIds, userId));
        var enrollmentByClass = membership.enrollments().stream()
                .collect(Collectors.toMap(enrollment -> enrollment.getTrainingClass().getId(), enrollment -> enrollment));
        return activities.stream().filter(activity -> {
            var day = activity.getCalendarDay();
            var block = day.getCalendarBlock();
            var enrollment = enrollmentByClass.get(block.getCalendarVersion().getTrainingClass().getId());
            boolean assignedSession = membership.staffClassIds().contains(block.getCalendarVersion().getTrainingClass().getId())
                    && assignedBlockIds.contains(block.getId());
            return Boolean.TRUE.equals(day.getIsActive()) && Boolean.TRUE.equals(block.getIsActive()) && !Boolean.TRUE.equals(day.getIsOffDay())
                    && (assignedSession || enrollment != null && !day.getDate().isBefore(enrollment.getEnrolledDate())
                        && (enrollment.getEndedDate() == null || !day.getDate().isAfter(enrollment.getEndedDate())));
        }).sorted(Comparator.comparing((ScheduledActivity activity) -> activity.getCalendarDay().getDate())
                .thenComparing(ScheduledActivity::getFromTime, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(activity -> activity.getCalendarDay().getCalendarBlock()
                        .getCalendarVersion().getTrainingClass().getCode())
                .thenComparing(ScheduledActivity::getOrderNo)
                .thenComparing(ScheduledActivity::getId)).toList();
    }

    private List<Item> mapStudentScheduleItems(List<ScheduledActivity> activities) {
        if (activities.isEmpty()) return List.of();
        var blockIds = activities.stream().map(activity -> activity.getCalendarDay().getCalendarBlock().getId())
                .distinct().toList();
        var blocks = calendarBlockRepository.findDistinctByIdIn(blockIds);
        Set<Long> userIds = new java.util.HashSet<>();
        blocks.forEach(b -> userIds.addAll(b.getTrainerIds()));
        activities.stream().map(ScheduledActivity::getPicId).filter(java.util.Objects::nonNull).forEach(userIds::add);
        Map<Long, UserDirectoryClient.UserSummary> usersById = userDirectoryClient.findUsersByIds(userIds);

        var trainerNames = blocks.stream()
                .collect(Collectors.toMap(CalendarBlock::getId, block -> block.getTrainerIds().stream()
                        .map(usersById::get)
                        .map(this::studentScheduleFullName)
                        .filter(name -> !name.isBlank()).distinct().sorted().toList()));
        return activities.stream().map(activity -> {
            var day = activity.getCalendarDay();
            var block = day.getCalendarBlock();
            var trainingClass = block.getCalendarVersion().getTrainingClass();
            String picName = activity.getPicId() != null && usersById.containsKey(activity.getPicId())
                    ? studentScheduleFullName(usersById.get(activity.getPicId()))
                    : (activity.getPicName() != null ? activity.getPicName() : "");
            return new Item(activity.getId(), trainingClass.getId(), trainingClass.getCode(), trainingClass.getName(),
                    block.getTitle(), day.getName(), activity.getName(), day.getDate(),
                    activity.getFromTime(), activity.getToTime(), activity.getVenue(),
                    picName, trainerNames.getOrDefault(block.getId(), List.of()),
                    activity.getTrainingFormat() == null ? null : activity.getTrainingFormat().getName());
        }).toList();
    }

    private String studentScheduleFullName(UserDirectoryClient.UserSummary user) {
        if (user == null) return "";
        if (user.fullName() != null && !user.fullName().isBlank()) return user.fullName().trim();
        return ((user.firstName() == null ? "" : user.firstName().trim()) + " "
                + (user.lastName() == null ? "" : user.lastName().trim())).trim();
    }

    @Override
    @Transactional
    public List<CalendarVersionSummaryResponse> getVersionsByClass(Long classId) {
        TrainingClass trainingClass = trainingClassRepository.findById(classId)
                .filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("TrainingClass not found with id: " + classId));

        List<CalendarVersion> versions = calendarVersionRepository.findByTrainingClassIdAndIsActiveTrueAndTrainingClassIsActiveTrueOrderByCreatedAtDesc(classId);
        if (versions.isEmpty()) {
            // Tự động sinh lịch 1.0 ban đầu nếu lớp chưa có lịch nào
            CalendarDetailResponse initial = generateInitialCalendar(classId);
            return Collections.singletonList(getSummaryById(initial.getId()));
        }

        for (CalendarVersion v : versions) {
            boolean isInitialDraft = v.getStatus() == CalendarStatus.DRAFT
                    && (v.getHistoryChange() == null || v.getHistoryChange().trim().isEmpty() || "INITIAL_GENERATED".equals(v.getHistoryChange()));
            if (isInitialDraft) {
                boolean updated = calendarSchedulerService.syncDraftWithTopicSyllabus(v);
                if (updated) {
                    calendarVersionRepository.save(v);
                    classActivityService.recordSystemHistory(trainingClass, ClassActivityAction.CALENDAR_SYLLABUS_RELOADED,
                            "has synchronized syllabus for calendar " + v.getVersion() + " (#" + v.getId() + ").", null);
                }
            }
        }

        return versions.stream()
                .map(calendarMapper::toSummaryResponse)
                .collect(Collectors.toList());
    }

    private CalendarVersionSummaryResponse getSummaryById(Long versionId) {
        CalendarVersion version = calendarVersionRepository.findById(versionId)
                .filter(v -> Boolean.TRUE.equals(v.getIsActive()) && Boolean.TRUE.equals(v.getTrainingClass().getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("CalendarVersion not found with id: " + versionId));
        return calendarMapper.toSummaryResponse(version);
    }

    @Override
    @Transactional
    public CalendarDetailResponse getCalendarDetail(Long versionId) {
        CalendarVersion version = calendarVersionRepository.findById(versionId)
                .filter(v -> Boolean.TRUE.equals(v.getIsActive()) && Boolean.TRUE.equals(v.getTrainingClass().getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("CalendarVersion not found with id: " + versionId));

        boolean isInitialDraft = version.getStatus() == CalendarStatus.DRAFT
                && (version.getHistoryChange() == null || version.getHistoryChange().trim().isEmpty() || "INITIAL_GENERATED".equals(version.getHistoryChange()));

        if (isInitialDraft) {
            boolean updated = calendarSchedulerService.syncDraftWithTopicSyllabus(version);
            if (updated) {
                version = calendarVersionRepository.save(version);
                classActivityService.recordSystemHistory(version.getTrainingClass(), ClassActivityAction.CALENDAR_SYLLABUS_RELOADED,
                        "has synchronized syllabus for calendar " + version.getVersion() + " (#" + version.getId() + ").", null);
            }
        }

        return calendarMapper.toDetailResponse(version);
    }

    @Override
    @Transactional
    public CalendarDetailResponse generateInitialCalendar(Long classId) {
        TrainingClass trainingClass = trainingClassRepository.findById(classId)
                .filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("TrainingClass not found with id: " + classId));

        Long academyBrandId = trainingClass.getAcademyBrand() != null ? trainingClass.getAcademyBrand().getId() : null;

        SlotPattern defaultPattern = null;
        if (academyBrandId != null) {
            List<SlotPattern> brandPatterns = slotPatternRepository.findByAcademyBrandIdAndIsActiveTrue(academyBrandId);
            if (!brandPatterns.isEmpty()) {
                defaultPattern = brandPatterns.get(0);
            }
        }
        if (defaultPattern == null) {
            List<SlotPattern> systemPatterns = slotPatternRepository.findByAcademyBrandIsNullAndDepartmentIdIsNullAndIsActiveTrue();
            if (!systemPatterns.isEmpty()) {
                defaultPattern = systemPatterns.get(0);
            } else {
                List<SlotPattern> all = slotPatternRepository.findAll((root, query, cb) -> cb.isTrue(root.get("isActive")));
                if (!all.isEmpty()) {
                    defaultPattern = all.get(0);
                }
            }
        }

        long existingCount = calendarVersionRepository.countByTrainingClassId(classId);
        int major = 1;
        int minor = (int) existingCount;
        String versionStr = major + "." + minor;

        CalendarVersion version = calendarSchedulerService.generateInitialCalendar(trainingClass, defaultPattern, versionStr);
        version.setMajorVersion(major);
        version.setMinorVersion(minor);
        version = calendarVersionRepository.save(version);
        classActivityService.recordHistory(trainingClass, ClassActivityAction.CALENDAR_CREATED,
                "has generated calendar " + version.getVersion() + " (#" + version.getId() + ").", null);

        return calendarMapper.toDetailResponse(version);
    }

    @Override
    @Transactional(readOnly = true)
    public CalendarDetailResponse previewRecalculate(Long versionId, CalendarRecalculatePreviewRequest request) {
        CalendarVersion existingVersion = calendarVersionRepository.findById(versionId)
                .filter(v -> Boolean.TRUE.equals(v.getIsActive()) && Boolean.TRUE.equals(v.getTrainingClass().getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("CalendarVersion not found with id: " + versionId));

        TrainingClass trainingClass = existingVersion.getTrainingClass();
        Long brandId = trainingClass.getAcademyBrand() != null ? trainingClass.getAcademyBrand().getId() : null;

        // Xây dựng bản copy in-memory để tái tính toán
        CalendarVersion tempVersion = CalendarVersion.builder()
                .id(existingVersion.getId())
                .trainingClass(trainingClass)
                .version(existingVersion.getVersion())
                .calendarName(existingVersion.getCalendarName())
                .status(existingVersion.getStatus())
                .historyChange(existingVersion.getHistoryChange())
                .classStartDate(existingVersion.getClassStartDate())
                .actualLearningStartDate(request.getActualLearningStartDate() != null
                        ? request.getActualLearningStartDate()
                        : existingVersion.getActualLearningStartDate())
                .baseVersionId(existingVersion.getBaseVersionId())
                .calendarBlocks(new ArrayList<>())
                .build();

        populateBlocksFromRequest(tempVersion, request.getBlocks());
        calendarSchedulerService.recalculateCascade(tempVersion, tempVersion.getActualLearningStartDate(), brandId);

        return calendarMapper.toDetailResponse(tempVersion);
    }

    @Override
    @Transactional
    public CalendarDetailResponse saveDraft(Long versionId, CalendarSaveDraftRequest request) {
        CalendarVersion version = calendarVersionRepository.findById(versionId)
                .filter(v -> Boolean.TRUE.equals(v.getIsActive()) && Boolean.TRUE.equals(v.getTrainingClass().getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("CalendarVersion not found with id: " + versionId));

        if (version.getStatus() != CalendarStatus.DRAFT) {
            throw new BadRequestException("Only DRAFT versions can be edited directly. For ACTIVE versions, please use 'Save as New Version'.");
        }

        // Check optimistic lock
        if (request.getExpectedVersionLock() != null && version.getVersionLock() != null
                && !request.getExpectedVersionLock().equals(version.getVersionLock())) {
            throw new BadRequestException("The calendar version was modified by another user. Please reload the page.");
        }

        TrainingClass trainingClass = version.getTrainingClass();
        Long brandId = trainingClass.getAcademyBrand() != null ? trainingClass.getAcademyBrand().getId() : null;

        if (request.getActualLearningStartDate() != null) {
            version.setActualLearningStartDate(request.getActualLearningStartDate());
        }

        // Xóa các block cũ và thay thế bằng các block mới cập nhật
        for (CalendarBlock block : version.getCalendarBlocks()) {
            calendarSchedulerService.clearDays(block);
            block.setIsActive(false);
        }
        version.getCalendarBlocks().clear();
        calendarVersionRepository.flush();

        populateBlocksFromRequest(version, request.getBlocks());

        // Đánh dấu người dùng đã chủ động chỉnh sửa và lưu -> bảo toàn bản này, không tự động sync đề cương đè lên nữa
        if (version.getHistoryChange() == null || version.getHistoryChange().trim().isEmpty() || "INITIAL_GENERATED".equals(version.getHistoryChange())) {
            version.setHistoryChange("MANUALLY_SAVED_DRAFT");
        }

        calendarSchedulerService.recalculateCascade(version, version.getActualLearningStartDate(), brandId);
        // Kiểm tra chu trình môn tiên quyết
        calendarConflictValidator.validatePrerequisiteCycles(version.getCalendarBlocks());
        // Kiểm tra xung đột phòng học (Phương án 2: Chặn cứng lúc Lưu nháp)
        calendarConflictValidator.validateRoomConflicts(version);
        version = calendarVersionRepository.save(version);

        classActivityService.recordHistory(trainingClass, ClassActivityAction.CALENDAR_DRAFT_SAVED,
                "has saved calendar draft " + version.getVersion() + " (#" + version.getId() + ").", null);

        return calendarMapper.toDetailResponse(version);
    }

    @Override
    @Transactional
    public CalendarDetailResponse saveAsNewVersion(Long versionId, CalendarSaveAsNewRequest request) {
        CalendarVersion source = calendarVersionRepository.findById(versionId)
                .filter(v -> Boolean.TRUE.equals(v.getIsActive()) && Boolean.TRUE.equals(v.getTrainingClass().getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("CalendarVersion not found with id: " + versionId));

        if (request.getHistoryChange() == null || request.getHistoryChange().trim().isEmpty()) {
            throw new BadRequestException("History change (reason for new version) is required.");
        }

        TrainingClass trainingClass = source.getTrainingClass();
        Long classId = trainingClass.getId();
        // Khóa dòng TrainingClass để đảm bảo không bị race condition khi sinh version
        trainingClass = trainingClassRepository.findByIdForUpdate(classId).orElse(trainingClass);
        Long brandId = trainingClass.getAcademyBrand() != null ? trainingClass.getAcademyBrand().getId() : null;

        List<CalendarVersion> allVersions = calendarVersionRepository.findByTrainingClassIdAndIsActiveTrueAndTrainingClassIsActiveTrueOrderByCreatedAtDesc(classId);
        SemanticVersion nextVer = computeNextSemanticVersion(allVersions, Boolean.TRUE.equals(request.getIsMajor()));
        String newVersionStr = nextVer.getVersionStr();

        String newCalendarName = trainingClass.getCode() + "_TrainingCalendar_version_" + newVersionStr;

        CalendarVersion newVersion = CalendarVersion.builder()
                .trainingClass(trainingClass)
                .majorVersion(nextVer.getMajor())
                .minorVersion(nextVer.getMinor())
                .version(newVersionStr)
                .calendarName(newCalendarName)
                .status(CalendarStatus.DRAFT)
                .historyChange(request.getHistoryChange().trim())
                .classStartDate(source.getClassStartDate())
                .actualLearningStartDate(request.getActualLearningStartDate() != null
                        ? request.getActualLearningStartDate()
                        : source.getActualLearningStartDate())
                .baseVersionId(source.getId())
                .calendarBlocks(new ArrayList<>())
                .build();

        if (request.getBlocks() != null && !request.getBlocks().isEmpty()) {
            populateBlocksFromRequest(newVersion, request.getBlocks());
        } else {
            // Copy deep từ source version nếu request không gửi kèm block
            deepCopyBlocks(source, newVersion);
        }

        calendarSchedulerService.recalculateCascade(newVersion, newVersion.getActualLearningStartDate(), brandId);
        // Kiểm tra chu trình môn tiên quyết
        calendarConflictValidator.validatePrerequisiteCycles(newVersion.getCalendarBlocks());
        // Kiểm tra xung đột phòng học (Phương án 2: Chặn cứng lúc Lưu phiên bản mới)
        calendarConflictValidator.validateRoomConflicts(newVersion);
        newVersion = calendarVersionRepository.save(newVersion);

        classActivityService.recordHistory(trainingClass, ClassActivityAction.CALENDAR_VERSION_CREATED,
                "has created calendar " + newVersion.getVersion() + " (#" + newVersion.getId()
                        + ") from " + source.getVersion() + " (#" + source.getId() + ").", request.getHistoryChange().trim());
        return calendarMapper.toDetailResponse(newVersion);
    }

    @Override
    @Transactional(readOnly = true)
    public CalendarActivationPreviewResponse getActivationPreview(Long draftId) {
        CalendarVersion draft = calendarVersionRepository.findById(draftId)
                .filter(v -> Boolean.TRUE.equals(v.getIsActive()) && Boolean.TRUE.equals(v.getTrainingClass().getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("CalendarVersion not found with id: " + draftId));

        if (draft.getStatus() != CalendarStatus.DRAFT) {
            throw new BadRequestException("Only DRAFT versions can be previewed for activation.");
        }

        TrainingClass trainingClass = draft.getTrainingClass();
        Long classId = trainingClass.getId();

        // Check Stale Base
        CalendarVersion currentActive = calendarVersionRepository
                .findFirstByTrainingClassIdAndStatus(classId, CalendarStatus.ACTIVE).orElse(null);
        boolean isStale = draft.getBaseVersionId() != null
                && currentActive != null
                && !draft.getBaseVersionId().equals(currentActive.getId());

        List<String> warnings = new ArrayList<>();
        if (isStale) {
            warnings.add("This draft was created from a base version older than the current Active version ("
                    + currentActive.getVersion() + "). Please review to avoid overwriting data.");
        }

        // Check Trainer & Venue conflicts
        List<String> conflictWarnings = calendarConflictValidator.checkConflicts(draft);
        warnings.addAll(conflictWarnings);

        // Check if class is COMPLETED
        boolean isClassCompleted = trainingClass.getStatus() == ClassStatus.COMPLETED;
        if (isClassCompleted) {
            warnings.add("The class is currently in 'Training completed' status. Activating this calendar will automatically revert it to 'In Progress', requiring an explanation reason.");
        }

        // 1. Sinh đề xuất Milestone (Step 1)
        List<ClassMilestoneResponse> proposedMilestones = milestoneSyncService.proposeMilestonesFromCalendar(draft);

        // 2. Thống kê tác động học viên (Step 2)
        List<Enrollment> enrollments = enrollmentRepository.findByTrainingClassId(classId);
        int total = enrollments.size();
        int activeCount = 0;
        int lateJoinCount = 0;
        int deferredCount = 0;
        int droppedCount = 0;

        LocalDate learningStart = draft.getActualLearningStartDate();
        for (Enrollment e : enrollments) {
            if (e.getStatus() == EnrollmentStatus.DEFERRED) {
                deferredCount++;
            } else if (e.getStatus() == EnrollmentStatus.DROPPED_OUT) {
                droppedCount++;
            } else if (e.getStatus() == EnrollmentStatus.ACTIVE) {
                activeCount++;
                if (learningStart != null && e.getEnrolledDate() != null && e.getEnrolledDate().isAfter(learningStart)) {
                    lateJoinCount++;
                }
            }
        }

        CalendarActivationPreviewResponse.TraineeImpactSummary impactSummary =
                CalendarActivationPreviewResponse.TraineeImpactSummary.builder()
                        .totalTrainees(total)
                        .activeTrainees(activeCount)
                        .lateJoinTrainees(lateJoinCount)
                        .deferredTrainees(deferredCount)
                        .droppedOutTrainees(droppedCount)
                        .build();

        return CalendarActivationPreviewResponse.builder()
                .versionId(draft.getId())
                .versionName(draft.getCalendarName())
                .version(draft.getVersion())
                .versionLock(draft.getVersionLock())
                .classId(classId)
                .classCode(trainingClass.getCode())
                .className(trainingClass.getName())
                .milestones(proposedMilestones)
                .totalTrainees(total)
                .activeTraineesCount(activeCount)
                .lateJoinTraineesCount(lateJoinCount)
                .deferredTraineesCount(deferredCount)
                .droppedTraineesCount(droppedCount)
                .impactSummary(impactSummary)
                .isStaleBase(isStale)
                .staleBase(isStale)
                .currentActiveVersionId(currentActive != null ? currentActive.getId() : null)
                .currentActiveVersionName(currentActive != null ? currentActive.getVersion() : null)
                .isClassCompleted(isClassCompleted)
                .willRevertCompletedClass(isClassCompleted)
                .warnings(warnings)
                .build();
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public CalendarDetailResponse activateCalendar(Long versionId, CalendarActivateRequest request) {
        if (request == null) {
            request = new CalendarActivateRequest();
        }

        CalendarVersion targetVersion = calendarVersionRepository.findById(versionId)
                .filter(v -> Boolean.TRUE.equals(v.getIsActive()) && Boolean.TRUE.equals(v.getTrainingClass().getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("CalendarVersion not found with id: " + versionId));

        if (targetVersion.getStatus() == CalendarStatus.ACTIVE) {
            throw new BadRequestException("This calendar version is already ACTIVE.");
        }

        if (targetVersion.getStatus() == CalendarStatus.INACTIVE) {
            throw new BadRequestException("Cannot activate an INACTIVE version directly. Please create a new draft.");
        }

        Long classId = targetVersion.getTrainingClass().getId();
        // Pessimistic locking TrainingClass to prevent race conditions during activation
        TrainingClass trainingClass = trainingClassRepository.findByIdForUpdate(classId)
                .orElseThrow(() -> new ResourceNotFoundException("TrainingClass not found with id: " + classId));

        // Check optimistic lock
        if (request.getExpectedVersionLock() != null && targetVersion.getVersionLock() != null
                && !request.getExpectedVersionLock().equals(targetVersion.getVersionLock())) {
            throw new BadRequestException("The calendar version was modified by another user. Please reload the page.");
        }

        // Check Stale Base
        CalendarVersion currentActive = calendarVersionRepository
                .findFirstByTrainingClassIdAndStatus(classId, CalendarStatus.ACTIVE).orElse(null);
        boolean isStale = targetVersion.getBaseVersionId() != null
                && currentActive != null
                && !targetVersion.getBaseVersionId().equals(currentActive.getId());
        if (isStale && !Boolean.TRUE.equals(request.getAcknowledgeStaleBase())) {
            throw new BadRequestException("The draft was created from a base version older than the current Active version. Please acknowledge before activating.");
        }

        // Validate prerequisite cycles
        calendarConflictValidator.validatePrerequisiteCycles(targetVersion.getCalendarBlocks());
        // Kiểm tra xung đột phòng học (Bảo đảm an toàn cả lúc Activate)
        calendarConflictValidator.validateRoomConflicts(targetVersion);

        // Check completed class requires reason
        if (trainingClass.getStatus() == ClassStatus.COMPLETED) {
            if (request.getReason() == null || request.getReason().trim().isEmpty()) {
                throw new BadRequestException("An activation reason is required when activating a calendar for a completed class.");
            }
        }

        // 1. Chuyển phiên bản ACTIVE hiện tại (nếu có) thành INACTIVE và flush ngay lập tức
        Long actorId = auditorProvider.getCurrentAuditor()
                .orElseThrow(() -> new BadCredentialsException("Authentication is required"));
        ClassStatus previousStatus = trainingClass.getStatus();
        Long deactivatedId = null;
        List<CalendarVersion> currentActiveList = calendarVersionRepository.findByTrainingClassIdAndStatusAndIsActiveTrueAndTrainingClassIsActiveTrue(classId, CalendarStatus.ACTIVE);
        for (CalendarVersion v : currentActiveList) {
            v.setStatus(CalendarStatus.INACTIVE);
            deactivatedId = v.getId();
        }
        calendarVersionRepository.saveAll(currentActiveList);
        calendarVersionRepository.flush(); // [BẮT BUỘC FLUSH NGAY ĐỂ TRÁNH TRÙNG PARTIAL UNIQUE INDEX]

        // 2. Chuyển target version thành ACTIVE
        targetVersion.setStatus(CalendarStatus.ACTIVE);
        targetVersion.setActivatedAt(LocalDateTime.now());
        targetVersion.setActivatedBy(actorId);
        targetVersion = calendarVersionRepository.saveAndFlush(targetVersion);

        // 3. Đồng bộ ngày học vào TrainingClass
        if (targetVersion.getActualLearningStartDate() != null) {
            trainingClass.setActualStartDate(targetVersion.getActualLearningStartDate());
        }
        LocalDate maxEndDate = null;
        for (CalendarBlock b : targetVersion.getCalendarBlocks()) {
            if (b.getEndDate() != null) {
                if (maxEndDate == null || b.getEndDate().isAfter(maxEndDate)) {
                    maxEndDate = b.getEndDate();
                }
            }
        }
        if (maxEndDate != null) {
            trainingClass.setActualEndDate(maxEndDate);
        }

        // Revert lớp completed về ONGOING (In Progress) nếu cần (Q6 - Screen S057)
        if (trainingClass.getStatus() == ClassStatus.COMPLETED) {
            trainingClass.setStatus(ClassStatus.ONGOING);
        }
        trainingClassRepository.save(trainingClass);

        // 4. Lưu / Đồng bộ ClassMilestone và ClassMilestoneTopic
        List<ClassMilestone> savedMilestones = milestoneSyncService.saveMilestonesFromRequest(
                trainingClass, targetVersion.getId(), request.getMilestones(), targetVersion);

        // 4.1 Đồng bộ ngày từ Milestone ngược lại CalendarBlock để Overview Chart và Gantt hiển thị chính xác
        milestoneSyncService.syncMilestonesToCalendarBlocks(targetVersion, savedMilestones);

        // 5. Phản ánh mốc sang học viên (Reflect to Trainees)
        int affectedCount = 0;
        if (!Boolean.FALSE.equals(request.getReflectToTrainees())) {
            affectedCount = milestoneSyncService.reflectMilestonesToTrainees(trainingClass, savedMilestones);
        }

        // 6. Ghi nhật ký kích hoạt CalendarActivationHistory
        CalendarActivationHistory history = CalendarActivationHistory.builder()
                .trainingClassId(classId)
                .activeVersionId(targetVersion.getId())
                .deactivatedVersionId(deactivatedId)
                .activatedBy(actorId)
                .activatedAt(targetVersion.getActivatedAt())
                .affectedTraineesCount(affectedCount)
                .reason(request.getReason() != null ? request.getReason() : request.getNote())
                .snapshotDiffJson("Activated version " + targetVersion.getVersion() + " with " + savedMilestones.size() + " milestones")
                .build();
        calendarActivationHistoryRepository.save(history);
        String activationReason = request.getReason() != null ? request.getReason() : request.getNote();
        classActivityService.recordHistory(trainingClass, ClassActivityAction.CALENDAR_ACTIVATED,
                "has activated calendar " + targetVersion.getVersion() + "; affected trainees: " + affectedCount + ".", activationReason);
        if (previousStatus == ClassStatus.COMPLETED) {
            classActivityService.recordHistory(trainingClass, ClassActivityAction.CLASS_STATUS_CHANGED,
                "has changed class status from COMPLETED to ONGOING after calendar activation.", activationReason);
        }

        return calendarMapper.toDetailResponse(targetVersion);
    }

    @Override
    @Transactional(readOnly = true)
    public CalendarOverviewChartResponse getOverviewChart(Long versionId) {
        CalendarVersion version = calendarVersionRepository.findById(versionId)
                .filter(v -> Boolean.TRUE.equals(v.getIsActive()) && Boolean.TRUE.equals(v.getTrainingClass().getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("CalendarVersion not found with id: " + versionId));
        return calendarMapper.toOverviewChartResponse(version);
    }

    @Override
    @Transactional(readOnly = true)
    public byte[] exportCalendar(Long versionId, String type) {
        CalendarVersion version = calendarVersionRepository.findById(versionId)
                .filter(v -> Boolean.TRUE.equals(v.getIsActive()) && Boolean.TRUE.equals(v.getTrainingClass().getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("CalendarVersion not found with id: " + versionId));

        return CalendarExcelExporter.exportToExcel(version, type);
    }

    @Override
    public CalendarBlockResponse getTopicBlockTemplate(Long topicId, Long slotPatternId, boolean combine) {
        SlotPattern pattern = null;
        if (slotPatternId != null) {
            pattern = slotPatternRepository.findById(slotPatternId).filter(e -> Boolean.TRUE.equals(e.getIsActive())).orElse(null);
        }
        if (pattern == null) {
            pattern = slotPatternRepository.findAll((root, query, cb) -> cb.isTrue(root.get("isActive"))).stream().findFirst().orElse(null);
        }
        CalendarBlock block = calendarSchedulerService.buildTopicBlockTemplate(topicId, pattern, combine);
        return calendarMapper.toBlockResponse(block);
    }

    private void populateBlocksFromRequest(CalendarVersion version, List<CalendarBlockUpdateRequest> blockRequests) {
        if (blockRequests == null) return;

        Map<Long, SlotPattern> patternCache = new HashMap<>();
        Map<Long, SlotSection> sectionCache = new HashMap<>();
        Map<Long, TrainingFormat> formatCache = new HashMap<>();
        Map<Long, TrainingRoom> roomCache = new HashMap<>();
        Map<Long, UserDirectoryClient.UserSummary> userCache = new HashMap<>();

        Map<Long, CalendarBlock> blockByReqIdMap = new HashMap<>();
        Map<Integer, CalendarBlock> blockBySeqMap = new HashMap<>();
        List<CalendarBlock> newBlocks = new ArrayList<>();

        int blockSeq = 1;
        for (CalendarBlockUpdateRequest bReq : blockRequests) {
            SlotPattern pattern = null;
            if (bReq.getSlotPatternId() != null) {
                pattern = patternCache.computeIfAbsent(bReq.getSlotPatternId(), id -> slotPatternRepository.findById(id).filter(e -> Boolean.TRUE.equals(e.getIsActive())).orElse(null));
            }

            ClassTopic classTopic = null;
            if (bReq.getClassTopicId() != null) {
                classTopic = classTopicRepository.findById(bReq.getClassTopicId()).filter(link -> Boolean.TRUE.equals(link.getIsActive())).orElse(null);
            }

            List<Long> trainerIds = new ArrayList<>();
            if (bReq.getTrainerIds() != null) {
                for (Long uid : bReq.getTrainerIds()) {
                    if (uid != null && !trainerIds.contains(uid)) trainerIds.add(uid);
                }
            }

            List<Long> mentorIds = new ArrayList<>();
            if (bReq.getMentorIds() != null) {
                for (Long uid : bReq.getMentorIds()) {
                    if (uid != null && !mentorIds.contains(uid)) mentorIds.add(uid);
                }
            }

            int seqNo = bReq.getSequenceNo() != null ? bReq.getSequenceNo() : blockSeq++;

            CalendarBlock block = CalendarBlock.builder()
                    .calendarVersion(version)
                    .classTopic(classTopic)
                    .blockType(bReq.getBlockType() != null ? bReq.getBlockType() : CalendarBlockType.TOPIC)
                    .title(bReq.getTitle() != null ? bReq.getTitle() : "Topic Block")
                    .sequenceNo(seqNo)
                    .slotPattern(pattern)
                    .startSectionNo(bReq.getStartSectionNo() != null ? bReq.getStartSectionNo() : 1)
                    .trainerIds(trainerIds)
                    .mentorIds(mentorIds)
                    .calendarDays(new ArrayList<>())
                    .build();

            if (bReq.getId() != null) {
                blockByReqIdMap.put(bReq.getId(), block);
            }
            blockBySeqMap.put(seqNo, block);

            if (bReq.getDays() != null) {
                int dayNo = 1;
                for (CalendarDayUpdateRequest dReq : bReq.getDays()) {
                    CalendarDay day = CalendarDay.builder()
                            .calendarBlock(block)
                            .dayNo(dReq.getDayNo() != null ? dReq.getDayNo() : dayNo++)
                            .name(dReq.getName() != null ? dReq.getName() : "Day " + dayNo)
                            .date(dReq.getDate())
                            .dayOfWeek(dReq.getDayOfWeek())
                            .isOffDay(Boolean.TRUE.equals(dReq.getIsOffDay()))
                            .isFixedDate(Boolean.TRUE.equals(dReq.getIsFixedDate()))
                            .sourceTopicSessionId(dReq.getSourceTopicSessionId())
                            .scheduledActivities(new ArrayList<>())
                            .build();

                    if (dReq.getActivities() != null) {
                        int actOrder = 1;
                        for (ScheduledActivityUpdateRequest aReq : dReq.getActivities()) {
                            UserDirectoryClient.UserSummary pic = null;
                            if (aReq.getPicId() != null) {
                                pic = userCache.computeIfAbsent(aReq.getPicId(), id -> userDirectoryClient.findUserById(id).orElse(null));
                            }

                            TrainingFormat tf = null;
                            if (aReq.getTrainingFormatId() != null) {
                                tf = formatCache.computeIfAbsent(aReq.getTrainingFormatId(), id -> trainingFormatRepository.findById(id).filter(e -> Boolean.TRUE.equals(e.getIsActive())).orElse(null));
                            }

                            SlotSection sec = null;
                            if (aReq.getSlotSectionId() != null) {
                                sec = sectionCache.computeIfAbsent(aReq.getSlotSectionId(), id -> slotSectionRepository.findById(id).filter(e -> Boolean.TRUE.equals(e.getIsActive())).orElse(null));
                            }

                            TrainingRoom room = null;
                            if (aReq.getTrainingRoomId() != null) {
                                room = roomCache.computeIfAbsent(aReq.getTrainingRoomId(), id -> trainingRoomRepository.findById(id).orElse(null));
                            }
                            if (room == null && aReq.getTrainingRoomCode() != null && !aReq.getTrainingRoomCode().isBlank()) {
                                room = trainingRoomRepository.findByCodeIgnoreCase(aReq.getTrainingRoomCode().trim()).orElse(null);
                            }
                            if (room == null) {
                                String roomNameCandidate = aReq.getTrainingRoomName() != null && !aReq.getTrainingRoomName().isBlank()
                                        ? aReq.getTrainingRoomName().trim()
                                        : (aReq.getVenue() != null && !aReq.getVenue().isBlank() ? aReq.getVenue().trim() : null);
                                if (roomNameCandidate != null) {
                                    room = trainingRoomRepository.findByNameIgnoreCase(roomNameCandidate).orElse(null);
                                    if (room == null && roomNameCandidate.contains(" (")) {
                                        String cleanName = roomNameCandidate.substring(0, roomNameCandidate.indexOf(" (")).trim();
                                        room = trainingRoomRepository.findByNameIgnoreCase(cleanName).orElse(null);
                                    }
                                }
                            }
                            String venue = aReq.getVenue();
                            if (room != null) {
                                venue = room.getName();
                                roomCache.put(room.getId(), room);
                            }

                            ScheduledActivity act = ScheduledActivity.builder()
                                    .calendarDay(day)
                                    .orderNo(aReq.getOrderNo() != null ? aReq.getOrderNo() : actOrder++)
                                    .name(aReq.getName())
                                    .picId(pic != null ? pic.id() : aReq.getPicId())
                                    .picCode(pic != null ? pic.userCode() : null)
                                    .picName(pic != null ? studentScheduleFullName(pic) : null)
                                    .contributionType(aReq.getContributionType())
                                    .trainingFormat(tf)
                                    .durationMinutes(aReq.getDurationMinutes())
                                    .slotSection(sec)
                                    .fromTime(aReq.getFromTime() != null ? aReq.getFromTime() : (sec != null ? sec.getStartTime() : null))
                                    .toTime(aReq.getToTime() != null ? aReq.getToTime() : (sec != null ? sec.getEndTime() : null))
                                    .trainingRoom(room)
                                    .venue(venue)
                                    .notes(aReq.getNotes())
                                    .sourceTopicActivityId(aReq.getSourceTopicActivityId())
                                    .build();

                            day.getScheduledActivities().add(act);
                        }
                    }

                    block.getCalendarDays().add(day);
                }
            }

            newBlocks.add(block);
        }

        // Pass 2: Gán điều kiện tiên quyết (Prerequisite Module)
        for (int i = 0; i < blockRequests.size(); i++) {
            CalendarBlockUpdateRequest bReq = blockRequests.get(i);
            CalendarBlock block = newBlocks.get(i);

            if (bReq.getPrerequisiteBlockId() != null) {
                CalendarBlock prereq = blockByReqIdMap.get(bReq.getPrerequisiteBlockId());
                if (prereq == null) {
                    prereq = blockBySeqMap.get(bReq.getPrerequisiteBlockId().intValue());
                }

                // Điều kiện bảo vệ: không phụ thuộc chính nó, và prerequisite phải đứng trước trong thứ tự
                if (prereq != null && prereq != block
                        && prereq.getSequenceNo() != null && block.getSequenceNo() != null
                        && prereq.getSequenceNo() < block.getSequenceNo()) {
                    block.setPrerequisiteBlock(prereq);
                }
            }
        }

        version.getCalendarBlocks().addAll(newBlocks);
    }

    private void deepCopyBlocks(CalendarVersion source, CalendarVersion target) {
        if (source.getCalendarBlocks() == null) return;

        Map<Long, CalendarBlock> oldIdToNewBlockMap = new HashMap<>();

        for (CalendarBlock sBlock : source.getCalendarBlocks()) {
            CalendarBlock tBlock = CalendarBlock.builder()
                    .calendarVersion(target)
                    .classTopic(sBlock.getClassTopic())
                    .blockType(sBlock.getBlockType())
                    .title(sBlock.getTitle())
                    .sequenceNo(sBlock.getSequenceNo())
                    .slotPattern(sBlock.getSlotPattern())
                    .startSectionNo(sBlock.getStartSectionNo())
                    .trainerIds(new ArrayList<>(sBlock.getTrainerIds()))
                    .mentorIds(new ArrayList<>(sBlock.getMentorIds()))
                    .startDate(sBlock.getStartDate())
                    .endDate(sBlock.getEndDate())
                    .calendarDays(new ArrayList<>())
                    .build();

            if (sBlock.getId() != null) {
                oldIdToNewBlockMap.put(sBlock.getId(), tBlock);
            }

            if (sBlock.getCalendarDays() != null) {
                for (CalendarDay sDay : sBlock.getCalendarDays()) {
                    CalendarDay tDay = CalendarDay.builder()
                            .calendarBlock(tBlock)
                            .dayNo(sDay.getDayNo())
                            .name(sDay.getName())
                            .date(sDay.getDate())
                            .dayOfWeek(sDay.getDayOfWeek())
                            .isOffDay(sDay.getIsOffDay())
                            .isFixedDate(sDay.getIsFixedDate())
                            .sourceTopicSessionId(sDay.getSourceTopicSessionId())
                            .scheduledActivities(new ArrayList<>())
                            .build();

                    if (sDay.getScheduledActivities() != null) {
                        for (ScheduledActivity sAct : sDay.getScheduledActivities()) {
                            ScheduledActivity tAct = ScheduledActivity.builder()
                                    .calendarDay(tDay)
                                    .orderNo(sAct.getOrderNo())
                                    .name(sAct.getName())
                                    .picId(sAct.getPicId())
                                    .picCode(sAct.getPicCode())
                                    .picName(sAct.getPicName())
                                    .contributionType(sAct.getContributionType())
                                    .trainingFormat(sAct.getTrainingFormat())
                                    .durationMinutes(sAct.getDurationMinutes())
                                    .slotSection(sAct.getSlotSection())
                                    .fromTime(sAct.getFromTime())
                                    .toTime(sAct.getToTime())
                                    .trainingRoom(sAct.getTrainingRoom())
                                    .venue(sAct.getVenue())
                                    .notes(sAct.getNotes())
                                    .sourceTopicActivityId(sAct.getSourceTopicActivityId())
                                    .build();
                            tDay.getScheduledActivities().add(tAct);
                        }
                    }

                    tBlock.getCalendarDays().add(tDay);
                }
            }

            target.getCalendarBlocks().add(tBlock);
        }

        // Pass 2: Ánh xạ lại prerequisiteBlock cho các block của target version
        for (int i = 0; i < source.getCalendarBlocks().size(); i++) {
            CalendarBlock sBlock = source.getCalendarBlocks().get(i);
            CalendarBlock tBlock = target.getCalendarBlocks().get(i);
            if (sBlock.getPrerequisiteBlock() != null && sBlock.getPrerequisiteBlock().getId() != null) {
                CalendarBlock newPrereq = oldIdToNewBlockMap.get(sBlock.getPrerequisiteBlock().getId());
                if (newPrereq != null) {
                    tBlock.setPrerequisiteBlock(newPrereq);
                }
            }
        }
    }

    @lombok.Value
    public static class SemanticVersion {
        int major;
        int minor;
        String versionStr;
    }

    private SemanticVersion computeNextSemanticVersion(List<CalendarVersion> versions, boolean isMajor) {
        if (versions == null || versions.isEmpty()) {
            return new SemanticVersion(1, 0, "1.0");
        }

        int maxMajor = 1;
        int maxMinor = 0;

        for (CalendarVersion v : versions) {
            int maj = v.getMajorVersion() != null ? v.getMajorVersion() : 1;
            int min = v.getMinorVersion() != null ? v.getMinorVersion() : 0;
            if (v.getVersion() != null && v.getVersion().contains(".")) {
                try {
                    String[] parts = v.getVersion().split("\\.");
                    maj = Integer.parseInt(parts[0]);
                    min = Integer.parseInt(parts[1]);
                } catch (Exception ignored) {
                }
            }
            if (maj > maxMajor) {
                maxMajor = maj;
                maxMinor = min;
            } else if (maj == maxMajor) {
                if (min > maxMinor) {
                    maxMinor = min;
                }
            }
        }

        int nextMajor;
        int nextMinor;
        if (isMajor) {
            nextMajor = maxMajor + 1;
            nextMinor = 0;
        } else {
            nextMajor = maxMajor;
            nextMinor = maxMinor + 1;
        }

        return new SemanticVersion(nextMajor, nextMinor, nextMajor + "." + nextMinor);
    }

    @Override
    @Transactional
    public CalendarDetailResponse reloadFromTopicSyllabus(Long versionId) {
        CalendarVersion version = calendarVersionRepository.findById(versionId)
                .filter(v -> Boolean.TRUE.equals(v.getIsActive()) && Boolean.TRUE.equals(v.getTrainingClass().getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("CalendarVersion not found with id: " + versionId));

        if (version.getStatus() != CalendarStatus.DRAFT) {
            throw new BadRequestException("Only DRAFT calendar versions can be reloaded from Topic Syllabus.");
        }

        calendarSchedulerService.reloadFromTopicSyllabus(version);
        version = calendarVersionRepository.save(version);
        classActivityService.recordHistory(version.getTrainingClass(), ClassActivityAction.CALENDAR_SYLLABUS_RELOADED,
                "has reloaded syllabus for calendar " + version.getVersion() + " (#" + version.getId() + ").", null);
        return calendarMapper.toDetailResponse(version);
    }

    @Override
    @Transactional(readOnly = true)
    public List<OccupiedRoomSlotResponse> getOccupiedRooms(Long versionId) {
        CalendarVersion version = calendarVersionRepository.findById(versionId)
                .filter(v -> Boolean.TRUE.equals(v.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("CalendarVersion not found with id: " + versionId));

        Long currentClassId = version.getTrainingClass() != null ? version.getTrainingClass().getId() : -1L;
        List<ScheduledActivity> occupiedActivities = scheduledActivityRepository.findActiveOccupiedRooms(currentClassId);

        return occupiedActivities.stream().map(sa -> {
            Long roomId = sa.getTrainingRoom() != null ? sa.getTrainingRoom().getId() : null;
            String roomCode = sa.getTrainingRoom() != null ? sa.getTrainingRoom().getCode() : null;
            String roomName = sa.getTrainingRoom() != null ? sa.getTrainingRoom().getName() : null;
            String venue = sa.getVenue();
            LocalDate date = sa.getCalendarDay() != null ? sa.getCalendarDay().getLearningDate() : null;
            Long slotSectionId = sa.getSlotSection() != null ? sa.getSlotSection().getId() : null;
            LocalTime fromTime = sa.getFromTime() != null ? sa.getFromTime() : (sa.getSlotSection() != null ? sa.getSlotSection().getStartTime() : null);
            LocalTime toTime = sa.getToTime() != null ? sa.getToTime() : (sa.getSlotSection() != null ? sa.getSlotSection().getEndTime() : null);

            var trainingClass = (sa.getCalendarDay() != null &&
                    sa.getCalendarDay().getCalendarBlock() != null &&
                    sa.getCalendarDay().getCalendarBlock().getCalendarVersion() != null)
                    ? sa.getCalendarDay().getCalendarBlock().getCalendarVersion().getTrainingClass()
                    : null;

            Long classId = trainingClass != null ? trainingClass.getId() : null;
            String classCode = trainingClass != null ? trainingClass.getCode() : null;
            String className = trainingClass != null ? trainingClass.getName() : null;

            return OccupiedRoomSlotResponse.builder()
                    .roomId(roomId)
                    .roomCode(roomCode)
                    .roomName(roomName)
                    .venue(venue)
                    .date(date)
                    .slotSectionId(slotSectionId)
                    .fromTime(fromTime)
                    .toTime(toTime)
                    .classId(classId)
                    .classCode(classCode)
                    .className(className)
                    .activityName(sa.getName())
                    .build();
        }).filter(r -> r.getDate() != null).toList();
    }

    private LocalDate occupiedFromDate(CalendarVersion version) {
        LocalDate from = version.getActualLearningStartDate() != null
                ? version.getActualLearningStartDate()
                : (version.getClassStartDate() != null ? version.getClassStartDate() : LocalDate.now());
        LocalDate today = LocalDate.now();
        if (from.isAfter(today)) from = today;
        return from.minusDays(7);
    }

    @Override
    @Transactional(readOnly = true)
    public List<OccupiedTrainerSlotResponse> getOccupiedTrainers(Long versionId) {
        CalendarVersion version = calendarVersionRepository.findById(versionId)
                .filter(v -> Boolean.TRUE.equals(v.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("CalendarVersion not found with id: " + versionId));

        Long currentClassId = version.getTrainingClass() != null ? version.getTrainingClass().getId() : -1L;
        List<ScheduledActivity> occupiedActivities = scheduledActivityRepository.findActiveOccupiedTrainers(currentClassId, occupiedFromDate(version));

        Map<String, OccupiedTrainerSlotResponse> slotMap = new HashMap<>();

        for (ScheduledActivity sa : occupiedActivities) {
            Long trainerId = sa.getPicId();
            if (trainerId == null) continue;

            LocalDate date = sa.getCalendarDay() != null ? sa.getCalendarDay().getLearningDate() : null;
            if (date == null) continue;

            String trainerName = sa.getPicName() != null ? sa.getPicName() : ("Trainer #" + trainerId);
            Long slotSectionId = sa.getSlotSection() != null ? sa.getSlotSection().getId() : null;
            LocalTime fromTime = sa.getFromTime() != null ? sa.getFromTime() : (sa.getSlotSection() != null ? sa.getSlotSection().getStartTime() : null);
            LocalTime toTime = sa.getToTime() != null ? sa.getToTime() : (sa.getSlotSection() != null ? sa.getSlotSection().getEndTime() : null);

            var trainingClass = (sa.getCalendarDay() != null &&
                    sa.getCalendarDay().getCalendarBlock() != null &&
                    sa.getCalendarDay().getCalendarBlock().getCalendarVersion() != null)
                    ? sa.getCalendarDay().getCalendarBlock().getCalendarVersion().getTrainingClass()
                    : null;

            Long classId = trainingClass != null ? trainingClass.getId() : null;
            String classCode = trainingClass != null ? trainingClass.getCode() : null;
            String className = trainingClass != null ? trainingClass.getName() : null;

            String key = trainerId + "_" + date + "_" + slotSectionId + "_" + fromTime + "_" + toTime;
            slotMap.put(key, OccupiedTrainerSlotResponse.builder()
                    .trainerId(trainerId)
                    .trainerName(trainerName)
                    .trainerEmail(null)
                    .date(date)
                    .slotSectionId(slotSectionId)
                    .fromTime(fromTime)
                    .toTime(toTime)
                    .classId(classId)
                    .classCode(classCode)
                    .className(className)
                    .activityName(sa.getName())
                    .build());
        }

        List<CalendarBlock> activeBlocks = calendarBlockRepository.findActiveBlocksWithTrainers(currentClassId);
        for (CalendarBlock cb : activeBlocks) {
            if (cb.getTrainerIds() == null || cb.getTrainerIds().isEmpty() || cb.getCalendarDays() == null) continue;
            var trainingClass = cb.getCalendarVersion() != null ? cb.getCalendarVersion().getTrainingClass() : null;
            Long classId = trainingClass != null ? trainingClass.getId() : null;
            String classCode = trainingClass != null ? trainingClass.getCode() : null;
            String className = trainingClass != null ? trainingClass.getName() : null;

            for (CalendarDay cd : cb.getCalendarDays()) {
                if (Boolean.TRUE.equals(cd.getIsOffDay()) || cd.getLearningDate() == null) continue;
                LocalDate date = cd.getLearningDate();

                if (cd.getScheduledActivities() != null && !cd.getScheduledActivities().isEmpty()) {
                    for (ScheduledActivity sa : cd.getScheduledActivities()) {
                        Long slotSectionId = sa.getSlotSection() != null ? sa.getSlotSection().getId() : null;
                        LocalTime fromTime = sa.getFromTime() != null ? sa.getFromTime() : (sa.getSlotSection() != null ? sa.getSlotSection().getStartTime() : null);
                        LocalTime toTime = sa.getToTime() != null ? sa.getToTime() : (sa.getSlotSection() != null ? sa.getSlotSection().getEndTime() : null);

                        for (Long trainerId : cb.getTrainerIds()) {
                            if (trainerId == null) continue;
                            String key = trainerId + "_" + date + "_" + slotSectionId + "_" + fromTime + "_" + toTime;
                            if (!slotMap.containsKey(key)) {
                                slotMap.put(key, OccupiedTrainerSlotResponse.builder()
                                        .trainerId(trainerId)
                                        .trainerName("Trainer #" + trainerId)
                                        .trainerEmail(null)
                                        .date(date)
                                        .slotSectionId(slotSectionId)
                                        .fromTime(fromTime)
                                        .toTime(toTime)
                                        .classId(classId)
                                        .classCode(classCode)
                                        .className(className)
                                        .activityName(sa.getName() != null ? sa.getName() : cb.getTitle())
                                        .build());
                            }
                        }
                    }
                } else if (cb.getSlotPattern() != null && cb.getSlotPattern().getSlotSections() != null) {
                    for (SlotSection ss : cb.getSlotPattern().getSlotSections()) {
                        if (!Boolean.TRUE.equals(ss.getIsActive())) continue;
                        if (ss.getDayOfWeek() != null && !ss.getDayOfWeek().equals(date.getDayOfWeek())) continue;
                        Long slotSectionId = ss.getId();
                        LocalTime fromTime = ss.getStartTime();
                        LocalTime toTime = ss.getEndTime();

                        for (Long trainerId : cb.getTrainerIds()) {
                            if (trainerId == null) continue;
                            String key = trainerId + "_" + date + "_" + slotSectionId + "_" + fromTime + "_" + toTime;
                            if (!slotMap.containsKey(key)) {
                                slotMap.put(key, OccupiedTrainerSlotResponse.builder()
                                        .trainerId(trainerId)
                                        .trainerName("Trainer #" + trainerId)
                                        .trainerEmail(null)
                                        .date(date)
                                        .slotSectionId(slotSectionId)
                                        .fromTime(fromTime)
                                        .toTime(toTime)
                                        .classId(classId)
                                        .classCode(classCode)
                                        .className(className)
                                        .activityName(cb.getTitle())
                                        .build());
                            }
                        }
                    }
                }
            }
        }

        return new ArrayList<>(slotMap.values());
    }
}
