package org.example.gradingservice.helper;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

public final class ReviewAuthIdentity {
    private ReviewAuthIdentity() { }
    public static UUID reviewerId(Long tenantId, Long userId) {
        if (tenantId == null || tenantId < 1 || userId == null || userId < 1) throw new IllegalArgumentException("Positive Auth user and tenant IDs are required");
        return UUID.nameUUIDFromBytes(("fams:review-auth:v1:"+tenantId+":"+userId).getBytes(StandardCharsets.UTF_8));
    }
}
