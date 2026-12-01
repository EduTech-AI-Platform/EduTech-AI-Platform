package fa.training.assessmentservice.controller;


import fa.training.assessmentservice.dto.QuestionFilter;
import fa.training.assessmentservice.dto.QuestionImportDtos.ImportResult;
import fa.training.assessmentservice.service.*;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.*;

@RestController
@RequestMapping("/api/v1/questions")
@RequiredArgsConstructor
public class QuestionFileController {
    private final QuestionImportService imports;
    private final QuestionFileService files;

    @GetMapping("/import-template")
    public ResponseEntity<byte[]> template() {
        return download(files.template(), "question-template.xlsx", false);
    }

    @GetMapping("/coding-import-template")
    public ResponseEntity<byte[]> codingTemplate() {
        return download(files.codingTemplate(), "coding-question-template.xlsx", false);
    }

    @PostMapping(value = "/import", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ImportResult importFile(@RequestParam UUID bankId, @RequestParam MultipartFile file) {
        return imports.importFile(bankId, file);
    }

    @GetMapping("/export")
    public ResponseEntity<byte[]> export(@ParameterObject @ModelAttribute QuestionFilter filter,
                                         @RequestParam(defaultValue = "EXCEL") String format) {
        boolean csv = "CSV".equalsIgnoreCase(format);
        return download(files.export(filter, format), "questions." + (csv ? "csv" : "xlsx"), csv);
    }

    private ResponseEntity<byte[]> download(byte[] data, String name, boolean csv) {
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + name + "\"")
                .contentType(MediaType.parseMediaType(csv ? "text/csv;charset=UTF-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(data);
    }
}
