package fa.training.courseservice.course_manager.dtos.requests;

import jakarta.validation.constraints.NotNull;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.LocalDate;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ClassTransferRequest {
    @NotNull(message = "Target class id is required")
    Long targetClassId;

    LocalDate transferDate;

    String reason;
}
