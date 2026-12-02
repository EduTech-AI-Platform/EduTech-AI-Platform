package fa.training.courseservice.course_manager.entites;

import org.hibernate.annotations.ColumnDefault;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

@Entity
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Table(
        name = "class_staffs",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_class_staff_class_user_role",
                        columnNames = {"training_class_id", "user_id", "staff_role_id"}
                )
        },
        indexes = {
                @Index(name = "idx_class_staffs_class", columnList = "training_class_id"),
                @Index(name = "idx_class_staffs_user", columnList = "user_id"),
                @Index(name = "idx_class_staffs_role", columnList = "staff_role_id")
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ClassStaff {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;

    @Column(name = "is_active", nullable = false)
    @ColumnDefault("true")
    @Builder.Default
    Boolean isActive = true;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "training_class_id", nullable = false)
    TrainingClass trainingClass;

    @Column(name = "user_id", nullable = false)
    Long userId;

    @Column(name = "user_code", length = 100)
    String userCode;

    @Column(name = "user_full_name", length = 255)
    String userFullName;

    @Column(name = "user_email", length = 255)
    String userEmail;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "staff_role_id", nullable = false)
    StaffRole role;
}
