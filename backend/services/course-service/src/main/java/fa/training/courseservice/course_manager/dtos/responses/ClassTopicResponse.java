package fa.training.courseservice.course_manager.dtos.responses;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ClassTopicResponse {
    Long id;
    Long trainingClassId;
    Long topicId;
    String topicCode;
    String topicName;
    String topicVersion;
    Long programTopicId;
    Integer sequenceNo;
    String instanceLabel;
    boolean additional;
}
