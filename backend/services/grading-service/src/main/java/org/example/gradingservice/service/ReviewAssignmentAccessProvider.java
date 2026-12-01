package org.example.gradingservice.service;

import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.example.gradingservice.dto.ReviewActor;
import java.util.UUID;

public interface ReviewAssignmentAccessProvider {
    // Adapter thật: xác thực người phân công + quyền quản lý trên Answer/class,
    // tenant đang hoạt động và reviewer đích đủ điều kiện tham gia.
    // Có quyền đọc/submit review không đồng nghĩa có quyền phân công.
    ReviewActor requireAssigner(UUID answerId, UUID reviewerId);

    default ReviewActor requireAutomaticAssigner() {
        throw new ReviewIntegrationUnavailableException(
                "Automatic assignment permission integration is not configured yet");
    }
}
