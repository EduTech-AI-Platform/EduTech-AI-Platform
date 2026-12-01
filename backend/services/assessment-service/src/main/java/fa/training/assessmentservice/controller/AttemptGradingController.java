package fa.training.assessmentservice.controller;

import fa.training.assessmentservice.dto.request.ManualGradeRequest;
import fa.training.assessmentservice.dto.response.AttemptGradingView;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.service.AttemptGradingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/assessment/{assessmentId}/grading")
public class AttemptGradingController {

    private final AttemptGradingService service;

    @GetMapping("/attempts/{attemptId}")
    public AttemptGradingView view(@AuthenticationPrincipal CurrentActor actor, @PathVariable UUID assessmentId,
                                   @PathVariable UUID attemptId) {
        return service.view(actor, assessmentId, attemptId);
    }

    @PutMapping("/attempts/{attemptId}/items/{questionId}")
    public AttemptGradingView saveGrade(@AuthenticationPrincipal CurrentActor actor, @PathVariable UUID assessmentId,
                                        @PathVariable UUID attemptId, @PathVariable UUID questionId,
                                        @Valid @RequestBody ManualGradeRequest request) {
        return service.saveGrade(actor, assessmentId, attemptId, questionId, request);
    }
}
