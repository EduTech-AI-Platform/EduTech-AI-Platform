package fa.training.assessmentservice.domain;

import fa.training.assessmentservice.base.crud.domain.BaseEntity;
import fa.training.assessmentservice.enums.QuestionEnums.CatalogStatus;
import fa.training.assessmentservice.enums.QuestionEnums.TagCategory;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "question_tag_groups", uniqueConstraints = @UniqueConstraint(columnNames = "normalized_name"))
@Getter
@Setter
public class TagGroup extends BaseEntity {
    @Version
    private Long lockVersion;
    @Column(nullable = false, length = 100)
    private String name;
    @Column(nullable = false, length = 100)
    private String normalizedName;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TagCategory category;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private CatalogStatus status = CatalogStatus.ACTIVE;
}

