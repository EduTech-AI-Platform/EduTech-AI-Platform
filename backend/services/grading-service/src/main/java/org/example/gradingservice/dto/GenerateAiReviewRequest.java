package org.example.gradingservice.dto;
import java.util.UUID;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;
@Getter @Setter
public class GenerateAiReviewRequest { @NotNull private UUID requestId; }
