package fa.training.userservice.usermanagement.rbac.trainee;

import fa.training.userservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.userservice.base.dataio.exporter.annotation.ExportField;
import fa.training.userservice.base.dataio.importer.annotation.ImportField;
import fa.training.userservice.base.dataio.template.annotation.ImportEntity;
import fa.training.userservice.init.annotation.ResourcePermission;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.time.LocalDate;

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "trainees")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("trainee")
@ExportEntity(fileName = "trainees", sheetName = "Trainees")
@ResourcePermission("TRAINEE")
public class Trainee extends User {

    @Column(name = "account", length = 100)
    @ImportField(name = "Account")
    @ExportField(name = "Account")
    String account;

    @Column(name = "personal_email", length = 150)
    @ImportField(name = "Personal Email")
    @ExportField(name = "Personal Email")
    String personalEmail;

    @Column(name = "national_id", length = 50)
    @ImportField(name = "National ID")
    @ExportField(name = "National ID")
    String nationalId;

    @Column(name = "employee_id", length = 50)
    @ImportField(name = "Employee ID")
    @ExportField(name = "Employee ID")
    String employeeId;

    @Column(name = "current_class", length = 100)
    @ImportField(name = "Current Class")
    @ExportField(name = "Current Class")
    String currentClass;

    @Column(name = "major", length = 100)
    @ImportField(name = "Major")
    @ExportField(name = "Major")
    String major;

    @Column(name = "faculty", length = 255)
    @ImportField(name = "Faculty")
    @ExportField(name = "Faculty")
    String faculty;

    @Column(name = "university", length = 255)
    @ImportField(name = "University")
    @ExportField(name = "University")
    String university;

    @Column(name = "gpa")
    @ImportField(name = "University GPA")
    @ExportField(name = "University GPA")
    Double gpa;

    @Column(name = "graduation_date", length = 50)
    @ImportField(name = "Graduation Date")
    @ExportField(name = "Graduation Date")
    String graduationDate;

    @Column(name = "language", length = 100)
    @ImportField(name = "Language")
    @ExportField(name = "Language")
    String language;

    @Column(name = "card_id", length = 50)
    @ImportField(name = "Card ID")
    @ExportField(name = "Card ID")
    String cardId;

    @Column(name = "gitlab_username", length = 100)
    @ImportField(name = "Gitlab Username")
    @ExportField(name = "Gitlab Username")
    String gitlabUsername;

    @Column(name = "note", length = 1000)
    @ImportField(name = "Note")
    @ExportField(name = "Note")
    String note;

    @Enumerated(EnumType.STRING)
    @Column(name = "academic_status", length = 30)
    @ImportField(name = "Academic Status")
    @ExportField(name = "Academic Status")
    AcademicStatus academicStatus;

    @Column(name = "enrollment_date")
    @ImportField(name = "Enrollment Date")
    @ExportField(name = "Enrollment Date")
    LocalDate enrollmentDate;

    /**
     * traineeCode delegates directly to userCode on the base User entity.
     */
    @Transient
    public String getTraineeCode() {
        return getUserCode();
    }

    public void setTraineeCode(String traineeCode) {
        setUserCode(traineeCode);
    }
    // Entry Info fields (FAMS F1S037)
    @Column(name = "toeic_score")
    @ImportField(name = "TOEIC Score")
    @ExportField(name = "TOEIC Score")
    Integer toeicScore;

    @Column(name = "english_communication_skill", length = 100)
    @ImportField(name = "English Communication Skill")
    @ExportField(name = "English Communication Skill")
    String englishCommunicationSkill;

    @Column(name = "technical_skill", length = 255)
    @ImportField(name = "Technical Skill")
    @ExportField(name = "Technical Skill")
    String technicalSkill;

    @Column(name = "interview_result", length = 100)
    @ImportField(name = "Interview Result")
    @ExportField(name = "Interview Result")
    String interviewResult;

    @Column(name = "interview_rank", length = 50)
    @ImportField(name = "Interview Rank")
    @ExportField(name = "Interview Rank")
    String interviewRank;

    public Double getUniversityGpa() {
        return gpa;
    }

    public void setUniversityGpa(Double universityGpa) {
        this.gpa = universityGpa;
    }

    /**
     * Compatibility accessor for legacy services and integrations. A subtype is
     * its own authenticated user after the JOINED migration.
     */
    @Transient
    public User getUser() {
        return this;
    }

    @Transient
    public void setUser(User user) {
        if (user != null && user != this) {
            copyCommonFieldsFrom(user);
        }
    }

    @PrePersist
    public void ensureTraineeDefaults() {
        if (this.getUserType() == null || this.getUserType() == UserType.STAFF) {
            this.setUserType(UserType.TRAINEE);
        }
        addType(UserType.TRAINEE);
    }
}
