package org.example.gradingservice.service;
import java.util.UUID;
import org.example.gradingservice.dto.ReviewInstructor;
/** Trusted course staffing adapter. Never resolve from client-supplied teacher IDs. */
public interface ReviewInstructorProvider {
    ReviewInstructor responsibleInstructor(Long tenantId, UUID assessmentId);
}
