package fa.training.assessmentservice.domain;

import fa.training.assessmentservice.base.crud.domain.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Getter
@Setter
@Table(name = "rubrics")
@FieldDefaults(level = AccessLevel.PRIVATE)
public class Rubric extends BaseEntity {

    @Column(nullable = false)
    Long tenantId;

    @Column(nullable = false, length = 255)
    String title;

    @Column(length = 2000)
    String description;

    LocalDateTime deletedAt;

}
