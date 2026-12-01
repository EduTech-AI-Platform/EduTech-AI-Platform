package org.example.gradingservice.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import java.util.List;

@Getter
@AllArgsConstructor
public class AssignedReviewPageResponse {
    private List<AssignedReviewResponse> content;
    private int page;
    private int size;
    private long totalElements;
    private int totalPages;
}
