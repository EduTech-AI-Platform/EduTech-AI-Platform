package fa.training.assessmentservice.service;

import fa.training.assessmentservice.base.crud.service.BaseCrudService;
import fa.training.assessmentservice.dto.*;
import fa.training.assessmentservice.dto.QuestionDtos.VersionCommand;
import java.util.UUID;

public interface TagGroupService extends BaseCrudService<UUID, TagGroupDTO, TagGroupFilter> {
    TagGroupDTO archive(UUID id, VersionCommand command);
}
