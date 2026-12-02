package fa.training.courseservice.course_manager.dtos.requests;

import fa.training.courseservice.base.crud.dto.BaseDTO;
import fa.training.courseservice.base.crud.dto.OnCreate;
import fa.training.courseservice.base.crud.dto.OnUpdate;
import fa.training.courseservice.course_manager.enums.ProgramStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.util.List;

@Getter
@Setter
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TrainingProgramRequest extends BaseDTO {

    public TrainingProgramRequest() {
        super();
        this.setIsActive(Boolean.TRUE);
    }

    @Builder
    public TrainingProgramRequest(
            String code,
            String version,
            String name,
            Long technicalGroupId,
            Long academyBrandId,
            ProgramStatus status,
            Long sourceProgramId,
            String contentLink,
            String description,
            List<Long> topicIds,
            Boolean isActive,
            Long rowVersion
    ) {
        super();
        this.code = code;
        this.version = version;
        this.name = name;
        this.technicalGroupId = technicalGroupId;
        this.academyBrandId = academyBrandId;
        this.status = status;
        this.sourceProgramId = sourceProgramId;
        this.contentLink = contentLink;
        this.description = description;
        this.topicIds = topicIds;
        this.setIsActive(isActive != null ? isActive : Boolean.TRUE);
        this.rowVersion = rowVersion;
    }

    @NotBlank(groups = OnCreate.class, message = "Code is required")
    @Size(max = 100, message = "Code must not exceed 100 characters")
    String code;

    @NotBlank(groups = OnCreate.class, message = "Version is required")
    @Size(max = 20, message = "Version must not exceed 20 characters")
    String version;

    @NotBlank(groups = OnCreate.class, message = "Name is required")
    @Size(max = 255, message = "Name must not exceed 255 characters")
    String name;

    @NotNull(groups = OnCreate.class, message = "Technical group is required")
    Long technicalGroupId;

    Long academyBrandId;

    ProgramStatus status;

    Long sourceProgramId;

    @Size(max = 1000, message = "Content link must not exceed 1000 characters")
    String contentLink;

    String description;

    /** Ordered list of topic IDs to associate with this program */
    List<Long> topicIds;

    /** Optimistic lock version */
    @NotNull(groups = OnUpdate.class, message = "rowVersion is required for update")
    Long rowVersion;
}
