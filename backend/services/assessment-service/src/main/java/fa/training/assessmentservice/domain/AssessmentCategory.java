package fa.training.assessmentservice.domain;

import fa.training.assessmentservice.base.crud.domain.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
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
@Table(name = "assessment_categories")
@FieldDefaults(level = AccessLevel.PRIVATE)
public class AssessmentCategory extends BaseEntity {

    @Column(nullable = false, unique = true, length = 100)
    String code;
    @Column(nullable = false, length = 100)
    String name;
    @Column(name = "description", length = 500)
    String description;
}
