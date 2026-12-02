package fa.training.courseservice.course_manager.entites;

import org.hibernate.annotations.SQLRestriction;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.courseservice.base.dataio.exporter.annotation.ExportField;
import fa.training.courseservice.course_manager.enums.ClassStatus;
import fa.training.courseservice.init.annotation.ResourceMenu;
import fa.training.courseservice.init.annotation.ResourcePermission;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(
        name = "training_classes",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_training_class_code", columnNames = {"code"})
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourcePermission("TRAINING_CLASS")
@ExportEntity(fileName = "training_classes", sheetName = "Training Classes")
@ResourceMenu(
        title = "Classes",
        group = "Course Management",
        icon = "graduation-cap",
        url = "/classes",
        order = 10,
        permission = "TRAINING_CLASS_READ"
)
public class TrainingClass extends BaseEntity {

    @Column(nullable = false, length = 100)
    @ExportField(name = "Code")
    String code;

    @Column(nullable = false, length = 255)
    @ExportField(name = "Name")
    String name;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "program_id", nullable = false)
    TrainingProgram program;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "academy_brand_id", nullable = false)
    AcademyBrand academyBrand;

    @Column(name = "department_id")
    Long departmentId;

    @Column(name = "department_name", length = 255)
    @ExportField(name = "Supplier Partner")
    String departmentName;

    @Column(length = 255)
    @ExportField(name = "Location")
    String location;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "trainee_type_id", nullable = false)
    TraineeType traineeType;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "training_format_id")
    TrainingFormat trainingFormat;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "delivery_type_id")
    DeliveryType deliveryType;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "skill_id")
    TechnicalGroup skill;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    @ExportField(name = "Status")
    ClassStatus status = ClassStatus.DRAFT;

    @ExportField(name = "Planned Trainee Count")
    Integer plannedTraineeCount;

    @Column(precision = 17, scale = 0)
    @ExportField(name = "Planned Revenue")
    BigDecimal plannedRevenue;

    @ExportField(name = "Global SE")
    Boolean globalSe;

    @ExportField(name = "Job Recommendation")
    Boolean jobRecommendation;

    @ExportField(name = "Salary Paid")
    Boolean salaryPaid;

    @Column(length = 255)
    @ExportField(name = "Key Program")
    String keyProgram;

    @Column(length = 100)
    @ExportField(name = "Scope")
    String scope;

    @Column(length = 100)
    @ExportField(name = "Subject Type")
    String subjectType;

    @Column(nullable = false)
    @ExportField(name = "Expected Start Date")
    LocalDate expectedStartDate;

    @Column(nullable = false)
    @ExportField(name = "Expected End Date")
    LocalDate expectedEndDate;

    @ExportField(name = "Actual Start Date")
    LocalDate actualStartDate;

    @ExportField(name = "Actual End Date")
    LocalDate actualEndDate;

    @ExportField(name = "Early Graduated Date")
    LocalDate earlyGraduatedDate;

    @Column(name = "topic_mark_weight")
    @Builder.Default
    Double topicMarkWeight = 70.0;

    @Column(name = "discipline_point_weight")
    @Builder.Default
    Double disciplinePointWeight = 30.0;

    @Column(name = "bonus_point_weight")
    @Builder.Default
    Double bonusPointWeight = 10.0;

    @Column(name = "penalty_point_weight")
    @Builder.Default
    Double penaltyPointWeight = 20.0;

    @Column(name = "has_no_allocation_needs")
    @Builder.Default
    Boolean hasNoAllocationNeeds = false;

    @Column(columnDefinition = "TEXT")
    @ExportField(name = "Note")
    String note;

    @SQLRestriction("is_active = true")
    @OneToMany(mappedBy = "trainingClass", cascade = CascadeType.ALL, orphanRemoval = false)
    @OrderBy("sequenceNo ASC")
    @Builder.Default
    List<ClassTopic> classTopics = new ArrayList<>();

    @SQLRestriction("is_active = true")
    @OneToMany(mappedBy = "trainingClass", cascade = CascadeType.ALL, orphanRemoval = false)
    @Builder.Default
    List<ClassStaff> classStaffs = new ArrayList<>();
}
