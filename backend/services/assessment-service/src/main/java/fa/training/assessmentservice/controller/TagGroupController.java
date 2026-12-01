package fa.training.assessmentservice.controller;

import fa.training.assessmentservice.base.crud.controller.BaseCrudController;
import fa.training.assessmentservice.dto.*;
import fa.training.assessmentservice.dto.QuestionDtos.VersionCommand;
import fa.training.assessmentservice.service.TagGroupService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/question-tag-groups")
public class TagGroupController extends BaseCrudController<UUID, TagGroupDTO, TagGroupFilter> {
    private final TagGroupService service;

    @Override
    protected TagGroupService getService() { return service; }

    @PostMapping("/{id}/archive")
    public TagGroupDTO archive(@PathVariable UUID id, @RequestBody VersionCommand command) {
        return service.archive(id, command);
    }
}
