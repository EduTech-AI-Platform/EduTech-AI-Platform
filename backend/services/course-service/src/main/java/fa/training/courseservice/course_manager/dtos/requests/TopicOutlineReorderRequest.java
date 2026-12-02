package fa.training.courseservice.course_manager.dtos.requests;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TopicOutlineReorderRequest {

    @NotNull(message = "Chapters list is required")
    List<@Valid ChapterOrder> chapters;

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @FieldDefaults(level = AccessLevel.PRIVATE)
    public static class ChapterOrder {
        @NotNull(message = "Chapter ID is required")
        Long chapterId;

        List<@Valid SessionOrder> sessions;
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @FieldDefaults(level = AccessLevel.PRIVATE)
    public static class SessionOrder {
        @NotNull(message = "Session ID is required")
        Long sessionId;

        List<Long> activityIds;
    }
}
