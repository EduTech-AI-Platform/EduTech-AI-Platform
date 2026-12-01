package org.example.gradingservice.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import java.util.UUID;

// Context nội bộ; API không nhận tenant/reviewer từ query hoặc request body.
@Getter
@AllArgsConstructor
public class ReviewActor {
    private final Long tenantId;
    private final UUID reviewerId;
}
