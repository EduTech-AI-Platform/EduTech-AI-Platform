package fa.training.assessmentservice.controller;

import fa.training.assessmentservice.base.crud.controller.BaseCrudController;
import fa.training.assessmentservice.dto.*;
import fa.training.assessmentservice.dto.QuestionDtos.VersionCommand;
import fa.training.assessmentservice.service.TagService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/question-tags")
public class TagController extends BaseCrudController<UUID, TagDTO, TagFilter> {
    private final TagService service;

    @Override
    protected TagService getService() { return service; }

    @PostMapping("/{id}/activate")
    public TagDTO activate(@PathVariable UUID id, @RequestBody VersionCommand command) {
        return service.activate(id, command);
    }

    @PostMapping("/{id}/archive")
    public TagDTO archive(@PathVariable UUID id, @RequestBody VersionCommand command) {
        return service.archive(id, command);
    }
}
