package fa.training.courseservice.course_manager.dtos.responses;

import fa.training.courseservice.course_manager.enums.ClassStatus;
import com.fasterxml.jackson.annotation.JsonFormat;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TrainingClassDetailResponse {
    Long id;
    String code;
    String name;
    ClassStatus status;

    Long programId;
    String programCode;
    String programName;
    String programVersion;

    Long academyBrandId;
    String academyBrandCode;
    String academyBrandName;

    Long traineeTypeId;
    String traineeTypeCode;
    String traineeTypeName;

    Long deliveryTypeId;
    String deliveryTypeCode;
    String deliveryTypeName;

    Integer plannedTraineeCount;
    @JsonFormat(shape = JsonFormat.Shape.STRING)
    BigDecimal plannedRevenue;
    Boolean globalSe;
    Boolean jobRecommendation;
    Boolean salaryPaid;
    String keyProgram;
    String scope;
    String subjectType;

    Long skillId;
    String skillCode;
    String skillName;

    LocalDate expectedStartDate;
    LocalDate expectedEndDate;
    LocalDate actualStartDate;
    LocalDate actualEndDate;

    Long departmentId;
    String departmentCode;
    String departmentName;
    String location;

    Long trainingFormatId;
    String trainingFormatCode;
    String trainingFormatName;

    LocalDate earlyGraduatedDate;
    String note;

    List<ClassTopicResponse> classTopics;
    List<ClassStaffResponse> classStaffs;
    List<String> myClassRoles;

    Boolean isActive;
    LocalDateTime createdAt;
    Long createdBy;
    LocalDateTime updatedAt;
    Long updatedBy;
}
