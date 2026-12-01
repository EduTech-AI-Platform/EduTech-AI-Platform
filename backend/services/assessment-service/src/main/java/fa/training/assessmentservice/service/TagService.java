package fa.training.assessmentservice.service;

import fa.training.assessmentservice.base.crud.service.BaseCrudService;
import fa.training.assessmentservice.dto.*;
import fa.training.assessmentservice.dto.QuestionDtos.VersionCommand;
import java.util.UUID;

public interface TagService extends BaseCrudService<UUID, TagDTO, TagFilter> {
    TagDTO activate(UUID id, VersionCommand command);
    TagDTO archive(UUID id, VersionCommand command);
}
