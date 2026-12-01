package fa.training.assessmentservice.controller;

import fa.training.assessmentservice.dto.AttemptDTO;
import fa.training.assessmentservice.dto.MyAttemptsDTO;
import fa.training.assessmentservice.dto.StartedAttempt;
import fa.training.assessmentservice.dto.request.SaveAnswersRequest;
import fa.training.assessmentservice.dto.response.SaveAnswersResponse;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.service.AttemptService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1")
public class AttemptController {

    private final AttemptService service;

    @PostMapping("/assessment/{assessmentId}/attempts")
    public ResponseEntity<AttemptDTO> start(@AuthenticationPrincipal CurrentActor actor,
                                            @PathVariable UUID assessmentId) {
        StartedAttempt started = service.start(actor, assessmentId);
        return ResponseEntity.status(started.created() ? HttpStatus.CREATED : HttpStatus.OK).body(started.attempt());
    }

    @GetMapping("/assessment/{assessmentId}/attempts/mine")
    public MyAttemptsDTO mine(@AuthenticationPrincipal CurrentActor actor, @PathVariable UUID assessmentId) {
        return service.mine(actor, assessmentId);
    }

    @GetMapping("/attempts/{id}")
    public AttemptDTO get(@AuthenticationPrincipal CurrentActor actor, @PathVariable UUID id) {
        return service.get(actor, id);
    }

    @PutMapping("/attempts/{id}/answers")
    public SaveAnswersResponse saveAnswers(@AuthenticationPrincipal CurrentActor actor, @PathVariable UUID id,
                                           @Valid @RequestBody SaveAnswersRequest request) {
        return service.saveAnswers(actor, id, request);
    }

    @PostMapping("/attempts/{id}/submit")
    public AttemptDTO submit(@AuthenticationPrincipal CurrentActor actor, @PathVariable UUID id,
                             @Valid @RequestBody(required = false) SaveAnswersRequest finalAnswers) {
        return service.submit(actor, id, finalAnswers);
    }
}
