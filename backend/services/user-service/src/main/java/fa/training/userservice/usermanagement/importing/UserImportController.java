package fa.training.userservice.usermanagement.importing;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/users/import")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class UserImportController {
    UserImportBatchService importService;

    @PostMapping(value = "/preview", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAuthority('USER_IMPORT')")
    public UserImportBatchDTO preview(@RequestParam("file") MultipartFile file,
                                      @RequestParam(value = "departmentId", required = false) Long departmentId) {
        return importService.preview(file, departmentId);
    }

    @PostMapping("/batches/{batchId}/confirm")
    @PreAuthorize("hasAuthority('USER_IMPORT')")
    public UserImportBatchDTO confirm(@PathVariable Long batchId) {
        return importService.confirm(batchId);
    }

    @GetMapping("/batches")
    @PreAuthorize("hasAuthority('USER_IMPORT')")
    public List<UserImportBatchDTO> getRecentBatches() {
        return importService.getRecentBatches();
    }

    @GetMapping("/batches/{batchId}")
    @PreAuthorize("hasAuthority('USER_IMPORT')")
    public UserImportBatchDTO getBatch(@PathVariable Long batchId) {
        return importService.getBatchDetails(batchId);
    }

    @GetMapping("/batches/{batchId}/errors")
    @PreAuthorize("hasAuthority('USER_IMPORT')")
    public ResponseEntity<byte[]> downloadErrors(@PathVariable Long batchId) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"user-import-" + batchId + "-errors.xlsx\"")
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(importService.generateErrorReport(batchId));
    }
}
