package org.example.gradingservice.service;

import org.example.gradingservice.dto.ReviewEligibilityContext;

/** Adapter nhóm sở hữu participant/Attempt/Auth: xác minh tenant hoạt động,
 * người học còn được tham gia đúng assessment/đợt đánh giá, bài đã nộp hợp lệ
 * và reviewer đủ điều kiện với loại SELF/PEER. Không suy ra eligible chỉ từ
 * một dòng assignment. Thiếu tích hợp phải báo 503, không mặc định true.
 */
public interface ReviewEligibilityProvider {
    boolean isEligible(ReviewEligibilityContext context);
}
