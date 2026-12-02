package fa.training.courseservice.system.topic_mark;

import fa.training.courseservice.course_manager.services.security.ClassSecurityService;
import fa.training.courseservice.system.topic_mark.dto.ClassTopicMarkResponse;
import fa.training.courseservice.system.topic_mark.dto.ClassTopicSummaryResponse;
import fa.training.courseservice.system.topic_mark.dto.SaveTopicMarkItemRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping({"/api/classes", "/api/training-classes"})
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Class Topic Marks", description = "Dynamic topic mark gradebook APIs mapped to assessment schemes")
public class ClassTopicMarkController {

    ClassTopicMarkService classTopicMarkService;
    ClassSecurityService classSecurityService;

    @GetMapping("/{classId}/topics")
    @Operation(summary = "Get list of topics configured for a training class")
    @PreAuthorize("hasAnyAuthority('TRAINEE_MARK_READ', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public List<ClassTopicSummaryResponse> getTopicsForClass(@PathVariable Long classId) {
        classSecurityService.assertCanViewClass(classId);
        return classTopicMarkService.getTopicsForClass(classId);
    }

    @GetMapping("/{classId}/topics/{topicId}/marks")
    @Operation(summary = "Get dynamic topic mark gradebook with assessment columns and trainee rows")
    @PreAuthorize("hasAnyAuthority('TRAINEE_MARK_READ', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ClassTopicMarkResponse getMarks(
            @PathVariable Long classId,
            @PathVariable Long topicId
    ) {
        classSecurityService.assertCanViewClass(classId);
        return classTopicMarkService.getMarks(classId, topicId);
    }

    @PutMapping("/{classId}/topics/{topicId}/marks")
    @Operation(summary = "Batch update slot scores for a topic assessment in a training class")
    @PreAuthorize("hasAnyAuthority('TRAINEE_MARK_UPDATE', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ClassTopicMarkResponse saveMarks(
            @PathVariable Long classId,
            @PathVariable Long topicId,
            @Valid @RequestBody List<@Valid SaveTopicMarkItemRequest> items
    ) {
        classSecurityService.assertCanManageMarks(classId);
        return classTopicMarkService.saveMarks(classId, topicId, items);
    }
}
