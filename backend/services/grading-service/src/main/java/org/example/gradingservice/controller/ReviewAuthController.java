package org.example.gradingservice.controller;

import lombok.RequiredArgsConstructor;
import org.example.gradingservice.dto.ReviewAuthenticatedPrincipal;
import org.example.gradingservice.helper.ReviewPermissionGuard;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController @RequiredArgsConstructor
@ConditionalOnProperty(name="app.review.auth.enabled",havingValue="true")
@RequestMapping("/api/v1/answer-reviews")
public class ReviewAuthController {
    private final ReviewPermissionGuard permissions;
    @GetMapping("/me")
    public ResponseEntity<ReviewAuthenticatedPrincipal> me(@AuthenticationPrincipal ReviewAuthenticatedPrincipal principal) {
        permissions.authenticatedActor();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(principal);
    }
}
