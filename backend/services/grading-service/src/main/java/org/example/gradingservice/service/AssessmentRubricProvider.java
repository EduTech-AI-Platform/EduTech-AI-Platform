package org.example.gradingservice.service;

import org.example.gradingservice.dto.AssessmentRubricVersion;
import java.util.UUID;

public interface AssessmentRubricProvider {
    AssessmentRubricVersion getVersion(Long tenantId, UUID rubricId, Integer versionNumber);
}
