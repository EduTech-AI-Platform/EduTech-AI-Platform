package fa.training.courseservice.course_manager.entites;

import org.hibernate.annotations.SQLRestriction;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.courseservice.base.dataio.exporter.annotation.ExportField;
import fa.training.courseservice.base.dataio.importer.annotation.ImportField;
import fa.training.courseservice.base.dataio.template.annotation.ImportEntity;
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
@Table(name = "topic_chapter")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("topic_chapter")
@ExportEntity(fileName = "topic_chapter", sheetName = "Topic Chapter")
@ResourcePermission("TOPIC_CHAPTER")
@ResourceMenu(title = "Topic Chapter", group = "Course Management", icon = "book", url = "/topic-chapter", order = 4, permission = "TOPIC_CHAPTER_READ")
public class TopicChapter extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "topic_id", nullable = false)
    Topic topic;

    @Column(name = "order_no", nullable = false)
    @ImportField(name = "Order No", required = true)
    @ExportField(name = "Order No")
    Integer orderNo;

    @Column(nullable = false, length = 255)
    @ImportField(name = "Name", required = true)
    @ExportField(name = "Name")
    String name;

    @SQLRestriction("is_active = true")
    @OneToMany(mappedBy = "chapter", cascade = CascadeType.ALL, orphanRemoval = false)
    @Builder.Default
    List<TopicSession> sessions = new ArrayList<>();
}
