package fa.training.userservice.usermanagement.rbac.instructor;

import fa.training.userservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.userservice.base.dataio.exporter.annotation.ExportField;
import fa.training.userservice.base.dataio.importer.annotation.ImportField;
import fa.training.userservice.base.dataio.template.annotation.ImportEntity;
import fa.training.userservice.init.annotation.ResourcePermission;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "instructors")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("instructor")
@ExportEntity(fileName = "instructors", sheetName = "Instructors")
@ResourcePermission("INSTRUCTOR")
public class Instructor extends User {

    @Column(name = "specialization", length = 255)
    @ImportField(name = "Specialization")
    @ExportField(name = "Specialization")
    String specialization;

    @Column(name = "degree", length = 100)
    @ImportField(name = "Degree")
    @ExportField(name = "Degree")
    String degree;

    @Column(name = "experience_years")
    @ImportField(name = "Experience Years")
    @ExportField(name = "Experience Years")
    Integer experienceYears;

    @Column(name = "contract_type", length = 50)
    @ImportField(name = "Contract Type")
    @ExportField(name = "Contract Type")
    String contractType;

    @Column(name = "bio", length = 2000)
    @ImportField(name = "Bio")
    @ExportField(name = "Bio")
    String bio;

    /**
     * instructorCode delegates directly to userCode on the base User entity.
     */
    @Transient
    public String getInstructorCode() {
        return getUserCode();
    }

    public void setInstructorCode(String instructorCode) {
        setUserCode(instructorCode);
    }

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
    public void ensureInstructorDefaults() {
        if (this.getUserType() == null || this.getUserType() == UserType.STAFF) {
            this.setUserType(UserType.INSTRUCTOR);
        }
        addType(UserType.INSTRUCTOR);
    }
}