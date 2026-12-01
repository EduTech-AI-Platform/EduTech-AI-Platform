package fa.training.assessmentservice.controller;

import fa.training.assessmentservice.base.crud.controller.BaseCrudController;
import fa.training.assessmentservice.dto.*;
import fa.training.assessmentservice.dto.QuestionDtos.VersionCommand;
import fa.training.assessmentservice.service.QuestionBankService;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;
import java.util.Map;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/question-banks")
public class QuestionBankController extends BaseCrudController<UUID, QuestionBankDTO, QuestionBankFilter> {
    private final QuestionBankService service;

    @Override
    protected QuestionBankService getService() { return service; }

    @GetMapping("/check-title")
    public Map<String, Boolean> checkTitle(
            @RequestParam String title,
            @RequestParam(required = false) UUID excludeId
    ) {
        return Map.of("available", service.isTitleAvailable(title, excludeId));
    }

    @GetMapping("/visible")
    public Page<QuestionBankDTO> getVisible(
            @ParameterObject @PageableDefault Pageable pageable,
            @RequestParam(required = false) String search,
            @ParameterObject @ModelAttribute QuestionBankFilter filter
    ) {
        return service.getVisible(pageable, search, filter);
    }

    @PostMapping("/{id}/archive")
    public QuestionBankDTO archive(@PathVariable UUID id, @RequestBody VersionCommand command) {
        return service.archive(id, command);
    }

    @PostMapping("/{id}/restore")
    public QuestionBankDTO restore(@PathVariable UUID id, @RequestBody VersionCommand command) {
        return service.restore(id, command);
    }

    @PostMapping("/{id}/publish")
    public QuestionBankDTO publish(@PathVariable UUID id, @RequestBody VersionCommand command) {
        return service.publish(id, command);
    }

    @PostMapping("/{id}/draft")
    public QuestionBankDTO moveToDraft(@PathVariable UUID id, @RequestBody VersionCommand command) {
        return service.moveToDraft(id, command);
    }
}

