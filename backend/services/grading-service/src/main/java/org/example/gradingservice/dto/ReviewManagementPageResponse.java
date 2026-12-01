package org.example.gradingservice.dto;

import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class ReviewManagementPageResponse {
    private List<ReviewManagementAssignmentResponse> content;
    private int page;
    private int size;
    private long totalElements;
    private int totalPages;
}
