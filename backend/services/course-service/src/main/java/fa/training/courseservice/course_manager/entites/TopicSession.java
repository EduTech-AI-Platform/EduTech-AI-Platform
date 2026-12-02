package fa.training.courseservice.course_manager.entites;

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

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "topic_session")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("topic_session")
@ExportEntity(fileName = "topic_session", sheetName = "Topic Session")
@ResourcePermission("TOPIC_SESSION")
@ResourceMenu(
        title = "Topic Session",
        group = "Course Management",
        icon = "calendar",
        url = "/topic-session",
        order = 5,
        permission = "TOPIC_SESSION_READ"
)
public class TopicSession extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "chapter_id", nullable = false)
    TopicChapter chapter;

    @Column(name = "session_no", nullable = false)
    @ImportField(name = "Session No", required = true)
    @ExportField(name = "Session No")
    Integer sessionNo;

    @Column(name = "order_no")
    @ImportField(name = "Order No")
    @ExportField(name = "Order No")
    Integer orderNo;

    @Column(length = 255)
    @ImportField(name = "Content")
    @ExportField(name = "Content")
    String content;

    @Column(columnDefinition = "TEXT")
    @ImportField(name = "Note")
    @ExportField(name = "Note")
    String note;
}
