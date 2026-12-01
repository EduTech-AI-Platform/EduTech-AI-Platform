package org.example.gradingservice.service;

import org.example.gradingservice.dto.CreateReviewAssignmentRequest;
import org.example.gradingservice.dto.CreateReviewAssignmentResponse;

public interface ReviewAssignmentService {
    CreateReviewAssignmentResponse create(CreateReviewAssignmentRequest request);
}
