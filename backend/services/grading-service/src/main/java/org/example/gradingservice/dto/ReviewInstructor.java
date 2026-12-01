package org.example.gradingservice.dto;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
@Getter @AllArgsConstructor
public class ReviewInstructor {
    private UUID userId;
    private String email;
}
