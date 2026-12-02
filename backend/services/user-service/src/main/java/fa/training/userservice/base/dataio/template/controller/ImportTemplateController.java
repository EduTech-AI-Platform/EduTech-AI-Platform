package fa.training.userservice.base.dataio.template.controller;

import fa.training.userservice.base.crud.authorization.CrudAuthorizationPolicy;
import fa.training.userservice.base.dataio.template.registry.ImportEntityRegistry;
import fa.training.userservice.base.dataio.template.service.ImportTemplateService;
import fa.training.userservice.usermanagement.importing.UserImportBatchService;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/import")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Import Template", description = "APIs for managing import templates")
public class ImportTemplateController {

    ImportTemplateService templateService;
    ImportEntityRegistry registry;
    CrudAuthorizationPolicy authorizationService;
    UserImportBatchService userImportBatchService;

    @GetMapping("/template")
    public ResponseEntity<byte[]> downloadTemplate(
            @RequestParam String entity) {

        if ("user".equalsIgnoreCase(entity)) {
            authorizationService.assertPermission("USER_IMPORT");
            authorizationService.assertGlobalScope("USER_ASSIGN_ROLE");
            return templateResponse("user-template.xlsx", userImportBatchService.generateTemplate());
        }

        Class<?> clazz = registry.getEntity(entity);

        if (clazz == null) {
            throw new RuntimeException("Unknown entity: " + entity);
        }

        byte[] file = templateService.generateTemplate(clazz);

        String filename = entity + "-template.xlsx";

        return templateResponse(filename, file);
    }

    private ResponseEntity<byte[]> templateResponse(String filename, byte[] file) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"" + filename + "\"")
                .header("Access-Control-Expose-Headers", "Content-Disposition")
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(file);
    }
}
