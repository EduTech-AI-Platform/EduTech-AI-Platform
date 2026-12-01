package org.example.gradingservice.service;

import org.example.gradingservice.dto.ReviewSubmittedWork;
import java.util.List;
import java.util.UUID;

/** Chỉ trả các bài đã nộp bất biến, cùng assessment/đợt đánh giá và học viên đủ điều kiện.
 * Nếu có nhiều attempt của cùng học viên, adapter phải xác định attempt được đánh giá.
 * Không ghép các Answer chỉ dựa trên ownerId hoặc tenantId.
 */
public interface ReviewSubmittedWorkProvider {
    List<ReviewSubmittedWork> getSubmittedWorks(Long tenantId, UUID assessmentId);
}
