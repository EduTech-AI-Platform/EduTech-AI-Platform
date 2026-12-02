package fa.training.courseservice.course_manager.dtos.requests;

import fa.training.courseservice.base.crud.dto.BaseDTO;
import fa.training.courseservice.base.crud.dto.OnCreate;
import fa.training.courseservice.base.crud.dto.OnUpdate;
import fa.training.courseservice.course_manager.enums.ClassStatus;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.*;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
@JsonIgnoreProperties(value = {"id"}, allowGetters = true)
public class TrainingClassRequest extends BaseDTO {

    @NotBlank(groups = OnCreate.class, message = "Code is required")
    @Pattern(regexp = "(?s).*\\S.*", groups = OnUpdate.class, message = "Code must not be blank")
    @Size(max = 100, message = "Code must not exceed 100 characters")
    String code;

    @NotBlank(groups = OnCreate.class, message = "Name is required")
    @Pattern(regexp = "(?s).*\\S.*", groups = OnUpdate.class, message = "Name must not be blank")
    @Size(max = 255, message = "Name must not exceed 255 characters")
    String name;

    @NotNull(groups = OnCreate.class, message = "Program ID is required")
    @Positive(message = "Program ID must be greater than 0")
    Long programId;

    @NotNull(groups = OnCreate.class, message = "Academy brand ID is required")
    @Positive(message = "Academy brand ID must be greater than 0")
    Long academyBrandId;

    @Positive(message = "Department ID must be greater than 0")
    Long departmentId;

    @Size(max = 255, message = "Location must not exceed 255 characters")
    String location;

    @JsonIgnore
    @Getter(AccessLevel.NONE)
    @Setter(AccessLevel.NONE)
    boolean departmentIdProvided;

    public void setDepartmentId(Long departmentId) {
        this.departmentId = departmentId;
        this.departmentIdProvided = true;
    }

    // Omitted Department preserves the relationship; explicit JSON null clears it.
    @JsonIgnore
    public boolean hasDepartmentId() {
        return departmentIdProvided || departmentId != null;
    }

    @NotNull(groups = OnCreate.class, message = "Trainee type ID is required")
    @Positive(message = "Trainee type ID must be greater than 0")
    Long traineeTypeId;

    @Positive(message = "Training format ID must be greater than 0")
    Long trainingFormatId;

    @Positive(message = "Delivery type ID must be greater than 0")
    Long deliveryTypeId;

    @Positive(message = "Skill ID must be greater than 0")
    Long skillId;

    ClassStatus status;

    @PositiveOrZero(message = "Planned trainee count must not be negative")
    Integer plannedTraineeCount;

    @DecimalMin(value = "0", message = "Planned revenue must not be negative")
    @Digits(integer = 17, fraction = 0, message = "Planned revenue must be a whole VND amount with at most 17 digits")
    BigDecimal plannedRevenue;

    Boolean globalSe;
    Boolean jobRecommendation;
    Boolean salaryPaid;

    @Size(max = 255, message = "Key program must not exceed 255 characters")
    String keyProgram;

    @Size(max = 100, message = "Scope must not exceed 100 characters")
    String scope;

    @Size(max = 100, message = "Subject type must not exceed 100 characters")
    String subjectType;

    @NotNull(groups = OnCreate.class, message = "Expected start date is required")
    LocalDate expectedStartDate;

    @NotNull(groups = OnCreate.class, message = "Expected end date is required")
    LocalDate expectedEndDate;

    LocalDate actualStartDate;
    LocalDate actualEndDate;
    LocalDate earlyGraduatedDate;
    String note;

    @jakarta.validation.Valid
    java.util.List<@NotNull ClassStaffRequest> classStaffs;
}
