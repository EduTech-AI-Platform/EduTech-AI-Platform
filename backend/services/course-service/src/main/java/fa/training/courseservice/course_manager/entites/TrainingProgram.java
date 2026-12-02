package fa.training.courseservice.course_manager.entites;

import org.hibernate.annotations.SQLRestriction;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.course_manager.enums.ProgramStatus;
import fa.training.courseservice.init.annotation.ResourceMenu;
import fa.training.courseservice.init.annotation.ResourcePermission;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.util.ArrayList;
import java.util.List;

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(
        name = "training_programs",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_program_code_version", columnNames = {"code", "version"})
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourcePermission("TRAINING_PROGRAM")
@ResourceMenu(
        title = "Training Programs",
        group = "Course Management",
        icon = "graduation-cap",
        url = "/training-programs",
        order = 5,
        permission = "TRAINING_PROGRAM_READ"
)
public class TrainingProgram extends BaseEntity {

    @Column(nullable = false, length = 100)
    String code;

    @Column(nullable = false, length = 20)
    String version;

    @Column(nullable = false, length = 255)
    String name;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "technical_group_id", nullable = false)
    TechnicalGroup technicalGroup;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "academy_brand_id")
    AcademyBrand academyBrand;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    ProgramStatus status = ProgramStatus.DRAFT;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "source_program_id")
    TrainingProgram sourceProgram;

    @Column(length = 1000)
    String contentLink;

    @Column(columnDefinition = "TEXT")
    String description;

    @Version
    @Column(name = "row_version", nullable = false)
    @Builder.Default
    Long rowVersion = 0L;

    @SQLRestriction("is_active = true")
    @OneToMany(mappedBy = "trainingProgram", cascade = CascadeType.ALL, orphanRemoval = false)
    @OrderBy("displayOrder ASC")
    @Builder.Default
    List<TrainingProgramTopic> programTopics = new ArrayList<>();
}
