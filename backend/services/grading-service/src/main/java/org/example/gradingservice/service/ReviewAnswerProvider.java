package org.example.gradingservice.service;

import org.example.gradingservice.dto.ReviewAnswerContent;
import java.util.UUID;

public interface ReviewAnswerProvider {
    // Adapter thật phải đọc Answer đã nộp/finalize và phiên bản đề tương ứng, không lấy đề mới nhất.
    // Đọc đúng Answer của phân công, không dùng questionId thay answerId.
    // Nội dung chỉ gồm đề bài/bài làm; không kèm đáp án mẫu, test ẩn hoặc PII.
    ReviewAnswerContent load(Long tenantId, UUID answerId);
}
