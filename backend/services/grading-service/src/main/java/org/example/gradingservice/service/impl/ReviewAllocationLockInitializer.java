package org.example.gradingservice.service.impl;

import lombok.RequiredArgsConstructor;
import org.example.gradingservice.domain.ReviewAllocationLock;
import org.example.gradingservice.repository.ReviewAllocationLockRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ReviewAllocationLockInitializer {
    private final ReviewAllocationLockRepository locks;
    // Guard tồn tại độc lập với dữ liệu phân công. Không commit dở một phân công.
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void ensureExists(Long tenantId) {
        if (!locks.existsById(tenantId)) locks.saveAndFlush(new ReviewAllocationLock(tenantId));
    }
}
