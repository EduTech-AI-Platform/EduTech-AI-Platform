package fa.training.courseservice.system.topic_mark.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** A topic available in the class – used to populate the Topic Code selector. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "A topic available within a training class")
public class ClassTopicSummaryResponse {

    @Schema(description = "ClassTopic row ID")
    private Long classTopicId;

    @Schema(description = "Topic ID (FK)")
    private Long topicId;

    @Schema(description = "Topic code, e.g. L2_JA_ORM")
    private String topicCode;

    @Schema(description = "Topic version string, e.g. 1.0")
    private String topicVersion;

    @Schema(description = "Topic display name")
    private String topicName;

    @Schema(description = "Sequence number within the class")
    private Integer sequenceNo;
}
