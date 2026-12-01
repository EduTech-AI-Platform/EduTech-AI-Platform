package org.example.gradingservice.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import java.time.Instant;

// Bản ghi kỹ thuật để hai request tự phân công cùng tenant không tạo trùng.
@Entity
@Getter
@NoArgsConstructor
@Table(name = "review_allocation_locks")
public class ReviewAllocationLock {
    @Id private Long tenantId;
    @Column(nullable = false, updatable = false) private Instant createdAt;
    public ReviewAllocationLock(Long tenantId) {
        this.tenantId = tenantId;
        this.createdAt = Instant.now();
    }
}
