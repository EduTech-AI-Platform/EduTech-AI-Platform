package org.example.gradingservice.service;

import java.util.UUID;

/** Nguồn release policy xác minh được; thiếu adapter không tự công bố kết quả. */
public interface ReviewResultReleaseProvider {
    boolean isReleased(Long tenantId, UUID assessmentId, UUID submissionId);
}
