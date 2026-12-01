package fa.training.assessmentservice.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public record SaveAnswersRequest(
        @NotNull @Size(max = 100) List<@Valid @NotNull AnswerInput> answers
) {

    public record AnswerInput(
            @NotNull UUID questionId,
            @Size(max = 10) List<UUID> selectedOptionIds,
            @Size(max = 100000) String text
    ) {
    }
}
