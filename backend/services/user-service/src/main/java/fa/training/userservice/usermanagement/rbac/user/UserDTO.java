package fa.training.userservice.usermanagement.rbac.user;

import fa.training.userservice.base.crud.dto.BaseDTO;
import fa.training.userservice.base.crud.dto.OnCreate;
import fa.training.userservice.base.crud.dto.OnUpdate;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.*;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import fa.training.userservice.usermanagement.notification.InvitationEmailStatus;
import fa.training.userservice.usermanagement.rbac.trainee.AcademicStatus;

import static com.fasterxml.jackson.annotation.JsonProperty.Access.WRITE_ONLY;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
@JsonIgnoreProperties(ignoreUnknown = true)
public class UserDTO extends BaseDTO {

    {
        setIsActive(false);
    }

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    UserStatus status;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    java.time.Instant accountSetupCompletedAt;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    InvitationEmailStatus invitationEmailStatus;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    Integer invitationEmailAttempts;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    String invitationEmailLastError;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    LocalDateTime invitationEmailUpdatedAt;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    Integer failedAttempts;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    LocalDateTime lockoutUntil;

    String traineeCode;

    @JsonIgnore
    public String getUserCode() {
        return traineeCode;
    }

    @JsonIgnore
    public void setUserCode(String userCode) {
        this.traineeCode = userCode;
    }

    Long levelId;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    String levelCode;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    String levelName;

    @NotBlank(groups = OnCreate.class, message = "Email is required")
    @Email(groups = {OnCreate.class, OnUpdate.class}, message = "Email should be valid")
    String email;

    @JsonProperty(access = WRITE_ONLY)
    @Size(min = 8, groups = OnUpdate.class, message = "Password must be at least 8 characters long")
    String password;

    public void setPassword(String password) {
        this.password = (password == null || password.isBlank()) ? null : password;
    }

    @NotBlank(groups = OnCreate.class, message = "First name is required")
    String firstName;

    String lastName;

    String phone;

    @NotNull(groups = {OnCreate.class, OnUpdate.class}, message = "Date of birth is required")
    @Past(groups = {OnCreate.class, OnUpdate.class}, message = "Date of birth must be in the past")
    LocalDate dateOfBirth;

    Gender gender;

    String address;

    String avatarUrl;

    /** Primary department (first of {@link #departmentIds}). Kept for backward compatibility. */
    Long departmentId;

    /** All departments the user works in; the first one is the primary department. */
    List<Long> departmentIds;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    List<String> departmentNames;

    Set<Long> roleIds;
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    List<UserRoleDTO> roles;
    Set<Long> skillIds;
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    List<String> skillNames;

    Boolean revokeOtherSessions;

    UserType userType;
    Set<UserType> userTypes;

    // Trainee-specific attributes
    String account;
    String personalEmail;
    String nationalId;
    String employeeId;
    String currentClass;
    String major;
    String faculty;
    String university;
    Double gpa;
    String graduationDate;
    String language;
    String cardId;
    String gitlabUsername;
    String note;
    AcademicStatus academicStatus;
    LocalDate enrollmentDate;

    // Instructor-specific attributes
    String specialization;
    String degree;
    Integer experienceYears;
    String contractType;
    String bio;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    public String getDepartmentName() {
        if (departmentNames != null && !departmentNames.isEmpty()) {
            return departmentNames.get(0);
        }
        return null;
    }

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    public List<String> getSkills() {
        return skillNames;
    }

    public static class UserDTOBuilder {
        public UserDTOBuilder() {
        }
    }
}
