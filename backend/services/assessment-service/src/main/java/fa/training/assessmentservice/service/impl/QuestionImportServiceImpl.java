package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.dto.QuestionDTO;
import fa.training.assessmentservice.dto.QuestionDtos.FieldError;
import fa.training.assessmentservice.dto.QuestionImportDtos.ImportResult;
import fa.training.assessmentservice.enums.QuestionBankStatus;
import fa.training.assessmentservice.exception.BadRequestException;
import fa.training.assessmentservice.exception.BusinessValidationException;
import fa.training.assessmentservice.exception.ResourceNotFoundException;
import fa.training.assessmentservice.mapper.QuestionFileCodec;
import fa.training.assessmentservice.repository.QuestionBankRepository;
import fa.training.assessmentservice.security.CurrentActor;
import fa.training.assessmentservice.service.BankQuestionService;
import fa.training.assessmentservice.service.QuestionImportService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

import static fa.training.assessmentservice.helper.QuestionRules.invalid;

@Service
@RequiredArgsConstructor
@Transactional
public class QuestionImportServiceImpl implements QuestionImportService {
    private static final long MAX_FILE_SIZE = 2L * 1024 * 1024;

    private final QuestionBankRepository banks;
    private final BankQuestionService questions;
    private final QuestionFileCodec codec;

    @Override
    public ImportResult importFile(UUID bankId, MultipartFile file) {
        requireDraftBank(bankId);
        if (file == null || file.isEmpty()) throw invalid("Import file is required");
        if (file.getSize() > MAX_FILE_SIZE)
            throw new org.springframework.web.multipart.MaxUploadSizeExceededException(MAX_FILE_SIZE);

        String fileName = file.getOriginalFilename() == null ? "questions.xlsx" : file.getOriginalFilename();
        List<QuestionDTO> requests;
        try {
            requests = codec.read(fileName, file.getBytes()).stream()
                    .map(row -> codec.decode(row, bankId, null))
                    .toList();
        } catch (BusinessValidationException | BadRequestException ex) {
            throw ex;
        } catch (Exception ex) {
            throw invalid("Cannot read uploaded question file");
        }

        validateRows(requests);
        var ids = new ArrayList<UUID>(requests.size());
        for (var request : requests) ids.add(questions.create(request).getId());
        return new ImportResult(ids.size(), List.copyOf(ids));
    }

    private void validateRows(List<QuestionDTO> requests) {
        var errors = new ArrayList<FieldError>();
        for (int index = 0; index < requests.size(); index++) {
            int rowNumber = index + 2;
            try {
                questions.validateFor(requests.get(index), true);
            } catch (BusinessValidationException ex) {
                ex.getErrors().forEach((field, messages) -> messages.forEach(message ->
                        errors.add(new FieldError("rows[" + rowNumber + "]." + field, "invalid", message))));
            } catch (ResourceNotFoundException | BadRequestException ex) {
                errors.add(new FieldError("rows[" + rowNumber + "]", "invalid", ex.getMessage()));
            }
        }
        if (!errors.isEmpty()) throw invalid("Question import contains invalid rows", errors);
    }

    private void requireDraftBank(UUID bankId) {
        if (bankId == null) throw invalid("bankId is required");
        var bank = banks.findById(bankId)
                .orElseThrow(() -> new ResourceNotFoundException("Question bank not found"));
        var actor = CurrentActor.require();
        boolean admin = actor.roles().stream().anyMatch(role -> "ADMIN".equalsIgnoreCase(role));
        boolean teacher = actor.roles().stream().anyMatch(role -> "TEACHER".equalsIgnoreCase(role));
        boolean faLibrary = bank.isShared() || bank.getCreatedBy() == null;
        boolean manageable = admin ? faLibrary : teacher && !bank.isShared()
                && Objects.equals(bank.getCreatedBy(), actor.userId());
        if (!manageable) throw new ResourceNotFoundException("Question bank not found");
        if (bank.getStatus() != QuestionBankStatus.DRAFT)
            throw new BadRequestException("Move the Question Bank to Draft before importing questions");
    }
}
