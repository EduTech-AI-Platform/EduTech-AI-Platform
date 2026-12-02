package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.course_manager.dtos.responses.CalendarBlockResponse;
import fa.training.courseservice.course_manager.dtos.responses.CalendarDayResponse;
import fa.training.courseservice.course_manager.dtos.responses.CalendarDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.CalendarOverviewChartResponse;
import fa.training.courseservice.course_manager.dtos.responses.CalendarVersionSummaryResponse;
import fa.training.courseservice.course_manager.dtos.responses.ScheduledActivityResponse;
import fa.training.courseservice.course_manager.dtos.responses.UserSummaryInfo;
import fa.training.courseservice.course_manager.entites.CalendarBlock;
import fa.training.courseservice.course_manager.entites.CalendarDay;
import fa.training.courseservice.course_manager.entites.CalendarVersion;
import fa.training.courseservice.course_manager.entites.ScheduledActivity;
import fa.training.courseservice.usermanagement.integration.UserDirectoryClient;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

@Component
public class CalendarMapper {

    private final UserDirectoryClient userDirectoryClient;

    public CalendarMapper() {
        this.userDirectoryClient = null;
    }

    @Autowired
    public CalendarMapper(UserDirectoryClient userDirectoryClient) {
        this.userDirectoryClient = userDirectoryClient;
    }

    public UserSummaryInfo toUserSummary(UserDirectoryClient.UserSummary user) {
        if (user == null) return null;
        String fullName = user.fullName();
        if (fullName == null || fullName.isBlank()) {
            String first = user.firstName() != null ? user.firstName().trim() : "";
            String last = user.lastName() != null ? user.lastName().trim() : "";
            fullName = (first + " " + last).trim();
        }
        return UserSummaryInfo.builder()
                .id(user.id())
                .userCode(user.userCode())
                .email(user.email())
                .fullName(fullName == null || fullName.isBlank() ? user.email() : fullName)
                .build();
    }

    private UserSummaryInfo resolveUserSummary(Long userId, String fallbackCode, String fallbackName) {
        if (userId == null) return null;
        if (userDirectoryClient != null) {
            UserSummaryInfo resolved = userDirectoryClient.findUserById(userId)
                    .map(this::toUserSummary)
                    .orElse(null);
            if (resolved != null) {
                return resolved;
            }
        }
        return UserSummaryInfo.builder()
                .id(userId)
                .userCode(fallbackCode)
                .fullName(fallbackName != null ? fallbackName : String.valueOf(userId))
                .build();
    }

    private List<UserSummaryInfo> resolveUserSummaries(List<Long> userIds) {
        if (userIds == null || userIds.isEmpty()) return new ArrayList<>();
        Map<Long, UserDirectoryClient.UserSummary> map = userDirectoryClient != null
                ? userDirectoryClient.findUsersByIds(userIds)
                : Map.of();
        return userIds.stream()
                .map(id -> {
                    UserDirectoryClient.UserSummary u = map.get(id);
                    if (u != null) return toUserSummary(u);
                    return UserSummaryInfo.builder().id(id).fullName(String.valueOf(id)).build();
                })
                .collect(Collectors.toList());
    }

    public ScheduledActivityResponse toActivityResponse(ScheduledActivity activity) {
        if (activity == null) return null;

        UserSummaryInfo picInfo = resolveUserSummary(activity.getPicId(), activity.getPicCode(), activity.getPicName());
        return ScheduledActivityResponse.builder()
                .id(activity.getId())
                .orderNo(activity.getOrderNo())
                .name(activity.getName())
                .picId(picInfo != null ? picInfo.getId() : null)
                .picCode(picInfo != null ? picInfo.getUserCode() : null)
                .picName(picInfo != null ? picInfo.getFullName() : null)
                .contributionType(activity.getContributionType())
                .contributionTypeDisplay(activity.getContributionType() != null ? activity.getContributionType().getDisplayName() : null)
                .trainingFormatId(activity.getTrainingFormat() != null ? activity.getTrainingFormat().getId() : null)
                .trainingFormatName(activity.getTrainingFormat() != null ? activity.getTrainingFormat().getName() : null)
                .durationMinutes(activity.getDurationMinutes())
                .slotSectionId(activity.getSlotSection() != null ? activity.getSlotSection().getId() : null)
                .sectionNo(activity.getSlotSection() != null ? activity.getSlotSection().getSectionNo() : null)
                .fromTime(activity.getFromTime())
                .toTime(activity.getToTime())
                .trainingRoomId(activity.getTrainingRoom() != null ? activity.getTrainingRoom().getId() : null)
                .trainingRoomCode(activity.getTrainingRoom() != null ? activity.getTrainingRoom().getCode() : null)
                .trainingRoomName(activity.getTrainingRoom() != null ? activity.getTrainingRoom().getName() : null)
                .venue(activity.getVenue() != null ? activity.getVenue() : (activity.getTrainingRoom() != null ? activity.getTrainingRoom().getName() : null))
                .notes(activity.getNotes())
                .sourceTopicActivityId(activity.getSourceTopicActivityId())
                .build();
    }

    public CalendarDayResponse toDayResponse(CalendarDay day) {
        if (day == null) return null;

        List<ScheduledActivityResponse> activityResponses = day.getScheduledActivities() != null
                ? day.getScheduledActivities().stream()
                .map(this::toActivityResponse)
                .collect(Collectors.toList())
                : new ArrayList<>();

        return CalendarDayResponse.builder()
                .id(day.getId())
                .dayNo(day.getDayNo())
                .name(day.getName())
                .date(day.getDate())
                .dayOfWeek(day.getDayOfWeek())
                .isOffDay(day.getIsOffDay())
                .isFixedDate(day.getIsFixedDate())
                .sourceTopicSessionId(day.getSourceTopicSessionId())
                .scheduledActivities(activityResponses)
                .build();
    }

    public CalendarBlockResponse toBlockResponse(CalendarBlock block) {
        if (block == null) return null;

        List<UserSummaryInfo> trainers = resolveUserSummaries(block.getTrainerIds());

        List<UserSummaryInfo> mentors = resolveUserSummaries(block.getMentorIds());

        List<CalendarDayResponse> days = block.getCalendarDays() != null
                ? block.getCalendarDays().stream().map(this::toDayResponse).collect(Collectors.toList())
                : new ArrayList<>();

        return CalendarBlockResponse.builder()
                .id(block.getId())
                .classTopicId(block.getClassTopic() != null ? block.getClassTopic().getId() : null)
                .blockType(block.getBlockType())
                .title(block.getTitle())
                .sequenceNo(block.getSequenceNo())
                .slotPatternId(block.getSlotPattern() != null ? block.getSlotPattern().getId() : null)
                .slotPatternName(block.getSlotPattern() != null ? block.getSlotPattern().getName() : null)
                .slotPatternCode(block.getSlotPattern() != null ? block.getSlotPattern().getCode() : null)
                .startSectionNo(block.getStartSectionNo())
                .prerequisiteBlockId(block.getPrerequisiteBlock() != null ? block.getPrerequisiteBlock().getId() : null)
                .prerequisiteBlockTitle(block.getPrerequisiteBlock() != null ? block.getPrerequisiteBlock().getTitle() : null)
                .trainers(trainers)
                .mentors(mentors)
                .startDate(block.getStartDate())
                .endDate(block.getEndDate())
                .calendarDays(days)
                .build();
    }

    public CalendarVersionSummaryResponse toSummaryResponse(CalendarVersion version) {
        if (version == null) return null;

        LocalDate startDate = null;
        LocalDate endDate = null;
        int totalDays = 0;

        if (version.getCalendarBlocks() != null && !version.getCalendarBlocks().isEmpty()) {
            for (CalendarBlock b : version.getCalendarBlocks()) {
                if (b.getStartDate() != null) {
                    if (startDate == null || b.getStartDate().isBefore(startDate)) {
                        startDate = b.getStartDate();
                    }
                }
                if (b.getEndDate() != null) {
                    if (endDate == null || b.getEndDate().isAfter(endDate)) {
                        endDate = b.getEndDate();
                    }
                }
                if (b.getCalendarDays() != null) {
                    totalDays += (int) b.getCalendarDays().stream()
                            .filter(d -> d.getIsOffDay() == null || !d.getIsOffDay())
                            .count();
                }
            }
        }

        return CalendarVersionSummaryResponse.builder()
                .id(version.getId())
                .trainingClassId(version.getTrainingClass() != null ? version.getTrainingClass().getId() : null)
                .classCode(version.getTrainingClass() != null ? version.getTrainingClass().getCode() : null)
                .className(version.getTrainingClass() != null ? version.getTrainingClass().getName() : null)
                .version(version.getVersion())
                .calendarName(version.getCalendarName())
                .status(version.getStatus())
                .historyChange(version.getHistoryChange())
                .classStartDate(version.getClassStartDate())
                .actualLearningStartDate(version.getActualLearningStartDate())
                .startDate(startDate)
                .endDate(endDate)
                .totalDays(totalDays)
                .versionLock(version.getVersionLock())
                .activatedAt(version.getActivatedAt())
                .activatedBy(version.getActivatedBy())
                .createdAt(version.getCreatedAt())
                .updatedAt(version.getUpdatedAt())
                .createdBy(version.getCreatedBy())
                .updatedBy(version.getUpdatedBy())
                .build();
    }

    public CalendarDetailResponse toDetailResponse(CalendarVersion version) {
        if (version == null) return null;

        LocalDate startDate = null;
        LocalDate endDate = null;
        int totalDays = 0;

        List<CalendarBlockResponse> blockResponses = new ArrayList<>();
        if (version.getCalendarBlocks() != null) {
            for (CalendarBlock b : version.getCalendarBlocks()) {
                if (b.getStartDate() != null) {
                    if (startDate == null || b.getStartDate().isBefore(startDate)) {
                        startDate = b.getStartDate();
                    }
                }
                if (b.getEndDate() != null) {
                    if (endDate == null || b.getEndDate().isAfter(endDate)) {
                        endDate = b.getEndDate();
                    }
                }
                if (b.getCalendarDays() != null) {
                    totalDays += (int) b.getCalendarDays().stream()
                            .filter(d -> d.getIsOffDay() == null || !d.getIsOffDay())
                            .count();
                }
                blockResponses.add(toBlockResponse(b));
            }
        }

        return CalendarDetailResponse.builder()
                .id(version.getId())
                .trainingClassId(version.getTrainingClass() != null ? version.getTrainingClass().getId() : null)
                .classCode(version.getTrainingClass() != null ? version.getTrainingClass().getCode() : null)
                .className(version.getTrainingClass() != null ? version.getTrainingClass().getName() : null)
                .version(version.getVersion())
                .calendarName(version.getCalendarName())
                .status(version.getStatus())
                .historyChange(version.getHistoryChange())
                .classStartDate(version.getClassStartDate())
                .actualLearningStartDate(version.getActualLearningStartDate())
                .startDate(startDate)
                .endDate(endDate)
                .totalDays(totalDays)
                .baseVersionId(version.getBaseVersionId())
                .versionLock(version.getVersionLock())
                .activatedAt(version.getActivatedAt())
                .activatedBy(version.getActivatedBy())
                .calendarBlocks(blockResponses)
                .build();
    }

    public CalendarOverviewChartResponse toOverviewChartResponse(CalendarVersion version) {
        if (version == null) return null;

        LocalDate startDate = null;
        LocalDate endDate = null;
        List<CalendarOverviewChartResponse.CalendarOverviewItemResponse> items = new ArrayList<>();

        if (version.getCalendarBlocks() != null) {
            for (CalendarBlock b : version.getCalendarBlocks()) {
                if (b.getStartDate() != null) {
                    if (startDate == null || b.getStartDate().isBefore(startDate)) {
                        startDate = b.getStartDate();
                    }
                }
                if (b.getEndDate() != null) {
                    if (endDate == null || b.getEndDate().isAfter(endDate)) {
                        endDate = b.getEndDate();
                    }
                }

                int durationDays = 0;
                if (b.getCalendarDays() != null) {
                    durationDays = (int) b.getCalendarDays().stream()
                            .filter(d -> d.getIsOffDay() == null || !d.getIsOffDay())
                            .count();
                }

                List<String> trainerNames = resolveUserSummaries(b.getTrainerIds()).stream()
                        .filter(Objects::nonNull)
                        .map(UserSummaryInfo::getFullName)
                        .collect(Collectors.toList());

                items.add(CalendarOverviewChartResponse.CalendarOverviewItemResponse.builder()
                        .blockId(b.getId())
                        .title(b.getTitle())
                        .blockType(b.getBlockType())
                        .sequenceNo(b.getSequenceNo())
                        .startDate(b.getStartDate())
                        .endDate(b.getEndDate())
                        .durationDays(durationDays)
                        .trainerNames(trainerNames)
                        .build());
            }
        }

        return CalendarOverviewChartResponse.builder()
                .versionId(version.getId())
                .calendarName(version.getCalendarName())
                .status(version.getStatus())
                .classStartDate(version.getClassStartDate())
                .actualLearningStartDate(version.getActualLearningStartDate())
                .startDate(startDate)
                .endDate(endDate)
                .items(items)
                .build();
    }
}
