package fa.training.assessmentservice.controller;

import fa.training.assessmentservice.base.crud.controller.BaseCrudController;
import fa.training.assessmentservice.dto.*;
import fa.training.assessmentservice.dto.QuestionDtos.*;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionStatus;
import fa.training.assessmentservice.service.BankQuestionService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import java.util.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/questions")
public class BankQuestionController extends BaseCrudController<UUID, QuestionDTO, QuestionFilter> {
    private final BankQuestionService service;

    @Override
    protected BankQuestionService getService() { return service; }

    @PostMapping("/batch")
    public ResponseEntity<List<QuestionDTO>> createBatch(@RequestBody List<QuestionDTO> requests) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createBatch(requests));
    }

    @PutMapping("/batch")
    public ResponseEntity<List<QuestionDTO>> updateBatch(@RequestBody List<QuestionDTO> requests) {
        return ResponseEntity.ok(service.updateBatch(requests));
    }

    @PostMapping("/counts/by-bank")
    public Map<UUID, Long> countByBankIds(@RequestBody List<UUID> bankIds) {
        return service.countByBankIds(bankIds);
    }

    @Override
    @DeleteMapping(value = "/{id}", params = "!expectedLockVersion")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping(value = "/{id}", params = "expectedLockVersion")
    public ResponseEntity<Void> deleteVersioned(@PathVariable UUID id, @RequestParam Long expectedLockVersion) {
        service.delete(id, expectedLockVersion);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}/options")
    public QuestionDTO options(@PathVariable UUID id, @RequestBody OptionsCommand command) {
        return service.setOptions(id, command);
    }

    @PutMapping("/{id}/answers")
    public QuestionDTO answers(@PathVariable UUID id, @RequestBody AnswersCommand command) {
        return service.setAnswers(id, command);
    }

    @PostMapping("/{id}/archive")
    public QuestionDTO archive(@PathVariable UUID id, @RequestBody VersionCommand command) {
        return service.status(id, QuestionStatus.ARCHIVED, command);
    }

    @PostMapping("/{id}/restore")
    public QuestionDTO restore(@PathVariable UUID id, @RequestBody VersionCommand command) {
        return service.status(id, QuestionStatus.ACTIVE, command);
    }

    @GetMapping("/{id}/versions")
    public List<QuestionDTO> history(@PathVariable UUID id) {
        return service.history(id);
    }

    @PostMapping("/{id}/versions/{number}/restore")
    public QuestionDTO restoreVersion(@PathVariable UUID id, @PathVariable int number, @RequestBody VersionCommand command) {
        return service.restoreRevision(id, number, command);
    }
}

