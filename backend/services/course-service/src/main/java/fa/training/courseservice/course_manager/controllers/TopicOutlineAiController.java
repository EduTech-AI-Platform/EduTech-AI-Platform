package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.course_manager.dtos.requests.TopicOutlineApplyRequest;
import fa.training.courseservice.course_manager.dtos.requests.TopicOutlinePreviewRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicOutlineApplyResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicOutlinePreviewResponse;
import fa.training.courseservice.course_manager.services.outline_ai.TopicOutlineAiService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/topics")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Topic Outline AI", description = "AI outline preview and apply endpoints")
public class TopicOutlineAiController {

    TopicOutlineAiService topicOutlineAiService;

    @PostMapping("/{topicId}/outline/preview")
    @Operation(summary = "Generate AI Outline Preview for a Topic (stateless, no DB change)")
    @PreAuthorize("hasAnyAuthority('TOPIC_READ', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<TopicOutlinePreviewResponse> previewOutline(
            @PathVariable Long topicId,
            @Valid @RequestBody(required = false) TopicOutlinePreviewRequest request
    ) {
        TopicOutlinePreviewRequest req = request != null ? request : new TopicOutlinePreviewRequest();
        return ResponseEntity.ok(topicOutlineAiService.previewOutline(topicId, req));
    }

    @PostMapping("/{topicId}/outline/apply")
    @Operation(summary = "Apply Outline to Topic (appends to existing outline)")
    @PreAuthorize("hasAnyAuthority('TOPIC_UPDATE', 'TOPIC_CREATE', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<TopicOutlineApplyResponse> applyOutline(
            @PathVariable Long topicId,
            @Valid @RequestBody TopicOutlineApplyRequest request
    ) {
        return ResponseEntity.ok(topicOutlineAiService.applyOutline(topicId, request));
    }
}

