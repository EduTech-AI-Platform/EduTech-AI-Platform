package fa.training.userservice.usermanagement.managedtrainee.dto;

import fa.training.userservice.usermanagement.managedtrainee.enums.ClassStatus;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/** A class the instructor is assigned to as TRAINER / MASTER_TRAINER (left sidebar item). */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TeachingClassResponse {

    Long classId;
    String code;
    String name;
    ClassStatus status;

    /** Staff role codes the instructor holds in this class, e.g. [MASTER_TRAINER, TRAINER]. */
    @Builder.Default
    List<String> myRoles = new ArrayList<>();

    LocalDate expectedStartDate;
    LocalDate expectedEndDate;
    LocalDate actualStartDate;
    LocalDate actualEndDate;

    /** Number of trainees with an ACTIVE / ENROLLED enrollment. */
    long traineeCount;
}
