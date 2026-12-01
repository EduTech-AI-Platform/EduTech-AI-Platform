package org.example.gradingservice.service;

import org.example.gradingservice.dto.ReviewActor;

public interface ReviewActorProvider {
    // Adapter thật phải xác thực actor, tenant hoạt động và quyền đọc review.
    // Service tiếp tục kiểm tra phân công trên từng đối tượng.
    ReviewActor currentReviewer();
}
