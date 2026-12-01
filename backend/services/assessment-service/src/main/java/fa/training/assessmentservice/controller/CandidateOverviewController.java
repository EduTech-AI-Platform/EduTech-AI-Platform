package fa.training.assessmentservice.controller;

import fa.training.assessmentservice.dto.response.CandidateAssessmentOverview;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.service.CandidateOverviewService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/candidates")
public class CandidateOverviewController {

    private final CandidateOverviewService service;

    @GetMapping("/assessments")
    public List<CandidateAssessmentOverview> assessments(@AuthenticationPrincipal CurrentActor actor) {
        return service.assessments(actor);
    }
}
