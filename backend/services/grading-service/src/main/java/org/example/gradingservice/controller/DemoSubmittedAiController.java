package org.example.gradingservice.controller;

import lombok.RequiredArgsConstructor;
import org.example.gradingservice.service.impl.DemoSubmittedAiService;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController @Profile("local-demo") @RequiredArgsConstructor
@ConditionalOnProperty(name="app.review.demo-submissions.enabled",havingValue="true")
@RequestMapping("/api/v1/dev/exm012/submissions")
public class DemoSubmittedAiController {
    private final DemoSubmittedAiService service;
    private final org.springframework.core.env.Environment environment;
    private final org.example.gradingservice.helper.ReviewPermissionGuard permissions;
    @PostMapping("/{attemptId}/ai-proposals")
    public ResponseEntity<DemoSubmittedAiService.Result> generate(@PathVariable UUID attemptId) {
        if (environment.getProperty("app.review.auth.enabled",Boolean.class,false)) {
            org.example.gradingservice.dto.ReviewActor actor = permissions.authenticatedActor();
            permissions.require(actor,org.example.gradingservice.enums.ReviewPermission.MODERATE,
                    org.example.gradingservice.mapper.DemoAiFormMapper.ASSESSMENT);
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.generate(attemptId));
    }
}
