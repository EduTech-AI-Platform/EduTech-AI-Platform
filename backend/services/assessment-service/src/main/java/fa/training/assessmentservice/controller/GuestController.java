package fa.training.assessmentservice.controller;

import fa.training.assessmentservice.dto.request.GuestEnterRequest;
import fa.training.assessmentservice.dto.request.JoinInviteLinkRequest;
import fa.training.assessmentservice.dto.response.GuestEnterResponse;
import fa.training.assessmentservice.dto.response.InviteLinkPreviewResponse;
import fa.training.assessmentservice.exception.GuestTokenUnavailableException;
import fa.training.assessmentservice.exception.error.ErrorResponse;
import fa.training.assessmentservice.service.GuestEntryService;
import fa.training.assessmentservice.service.InviteLinkJoinService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/guest")
public class GuestController {

    private final GuestEntryService service;
    private final InviteLinkJoinService joinService;

    @PostMapping("/enter")
    public GuestEnterResponse enter(@Valid @RequestBody GuestEnterRequest request) {
        return service.enter(request.token());
    }

    @PostMapping("/links/preview")
    public InviteLinkPreviewResponse preview(@Valid @RequestBody GuestEnterRequest request) {
        return joinService.preview(request.token());
    }

    @PostMapping("/links/join")
    public GuestEnterResponse join(@Valid @RequestBody JoinInviteLinkRequest request) {
        return joinService.join(request);
    }

    @ExceptionHandler(GuestTokenUnavailableException.class)
    public ResponseEntity<ErrorResponse> tokenServiceUnavailable() {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(new ErrorResponse(
                HttpStatus.SERVICE_UNAVAILABLE.value(),
                "The exam entrance is temporarily unavailable. Please try again in a moment.",
                LocalDateTime.now()));
    }
}
