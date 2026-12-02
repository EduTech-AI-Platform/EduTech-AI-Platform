package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.course_manager.dtos.requests.TopicOutlineReorderRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicChapterTreeResponse;
import jakarta.validation.Valid;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.dataio.importer.result.ImportResult;
import fa.training.courseservice.base.dataio.importer.result.RowError;
import fa.training.courseservice.course_manager.base.BaseMultiCrudDataIoController;
import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.TopicRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicImportResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicSummaryResponse;
import fa.training.courseservice.course_manager.entites.Topic;
import fa.training.courseservice.course_manager.enums.TopicStatus;
import fa.training.courseservice.course_manager.repositories.TopicRepository;
import fa.training.courseservice.course_manager.services.topic.TopicService;
import fa.training.courseservice.course_manager.utils.TopicFilter;
import fa.training.courseservice.exception.BadRequestException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@Slf4j
@RestController
@RequiredArgsConstructor
@RequestMapping("/api/topics")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Topic", description = "APIs for managing topics")
public class TopicController
        extends BaseMultiCrudDataIoController<
                Topic,
                Long,
                TopicRequest,
                TopicSummaryResponse,
                TopicDetailResponse,
                TopicFilter> {

    TopicService topicService;
    TopicRepository topicRepository;

    @Override
    protected BaseCrudRepository<Topic, Long> getRepository() {
        return topicRepository;
    }

    @Override
    protected Class<Topic> getEntityClass() {
        return Topic.class;
    }

    @Override
    protected BaseMultiCrudService<Long, TopicRequest, TopicSummaryResponse, TopicDetailResponse, TopicFilter> getService() {
        return topicService;
    }

    @GetMapping("/by-status")
    @Operation(summary = "Get list of topics by status")
    public ResponseEntity<List<TopicSummaryResponse>> getTopicsByStatus(
            @RequestParam TopicStatus status
    ) {
        return ResponseEntity.ok(topicService.getTopicsByStatus(status));
    }

    @GetMapping("/by-status/page")
    @Operation(summary = "Get paginated topics by status")
    public ResponseEntity<Page<TopicSummaryResponse>> getTopicsByStatusPage(
            @RequestParam TopicStatus status,
            @PageableDefault Pageable pageable
    ) {
        return ResponseEntity.ok(topicService.getTopicsByStatus(status, pageable));
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Change status of a topic (validates total assessment weight percent = 100 when transitioning to ACTIVE)")
    public ResponseEntity<TopicDetailResponse> changeStatus(
            @PathVariable Long id,
            @RequestParam TopicStatus status
    ) {
        return ResponseEntity.ok(topicService.changeStatus(id, status));
    }

    @PostMapping("/{id}/clone")
    @Operation(summary = "Clone an existing topic to create a new version in DRAFT status")
    public ResponseEntity<TopicDetailResponse> cloneTopic(
            @PathVariable Long id,
            @RequestParam String newVersion
    ) {
        return ResponseEntity.ok(topicService.cloneTopic(id, newVersion));
    }

    @GetMapping("/{id}/export-syllabus")
    @Operation(summary = "Export topic syllabus to Excel format matching FAMS template (.xlsx)")
    @PreAuthorize("hasAnyAuthority('TOPIC_READ', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<byte[]> exportTopicSyllabus(@PathVariable Long id) {
        TopicDetailResponse topic = topicService.getById(id);
        byte[] content = topicService.exportTopicSyllabus(id);
        String code = topic != null && topic.getCode() != null ? topic.getCode() : ("topic_" + id);
        String version = topic != null && topic.getVersion() != null ? topic.getVersion() : "1.0";
        String filename = code + "_v" + version + "_Syllabus.xlsx";

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(content);
    }

    @PostMapping(value = "/import-syllabus", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Import topic syllabus from multi-sheet Excel (.xlsx) matching FAMS template")
    @PreAuthorize("hasAnyAuthority('TOPIC_CREATE', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ResponseEntity<TopicImportResponse> importTopicSyllabus(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "overwrite", defaultValue = "false") boolean overwrite
    ) {
        return ResponseEntity.ok(topicService.importTopicSyllabus(file, overwrite));
    }

    /** /import here may run the syllabus import, which the generic row preview cannot simulate. */
    @Override
    protected boolean supportsImportPreview() {
        return false;
    }

    @Override
    @PostMapping(value = "/import", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyAuthority('TOPIC_CREATE', 'ROLE_ADMIN') or hasRole('ADMIN')")
    public ImportResult importFile(
            @RequestParam("file") MultipartFile file
    ) {
        String filename = file.getOriginalFilename();
        if (filename != null && (filename.toLowerCase().endsWith(".xlsx") || filename.toLowerCase().endsWith(".xls"))) {
            try {
                topicService.importTopicSyllabus(file, true);
                ImportResult result = new ImportResult();
                result.setSuccessCount(1);
                result.setFailureCount(0);
                return result;
            } catch (BadRequestException e) {
                if (e.getMessage() != null && e.getMessage().contains("Invalid Excel template: Sheet 'Syllabus' is missing")) {
                    return super.importFile(file);
                }
                ImportResult result = new ImportResult();
                result.setSuccessCount(0);
                result.setFailureCount(1);
                result.getErrors().add(new RowError(1, e.getMessage()));
                return result;
            } catch (Exception e) {
                log.error("Failed to import topic Excel file", e);
                ImportResult result = new ImportResult();
                result.setSuccessCount(0);
                result.setFailureCount(1);
                result.getErrors().add(new RowError(1, e.getMessage() != null ? e.getMessage() : "Import failed"));
                return result;
            }
        }
        return super.importFile(file);
    }

    @PutMapping("/{id}/outline/order")
    @Operation(summary = "Reorder sessions and activities in topic outline")
    public ResponseEntity<List<TopicChapterTreeResponse>> reorderOutline(
            @PathVariable Long id,
            @Valid @RequestBody TopicOutlineReorderRequest request
    ) {
        return ResponseEntity.ok(topicService.reorderOutline(id, request));
    }
}
