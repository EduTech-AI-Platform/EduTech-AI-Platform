package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.mapper.QuestionFileCodec;
import fa.training.assessmentservice.dto.QuestionFilter;
import fa.training.assessmentservice.exception.BadRequestException;
import fa.training.assessmentservice.service.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class QuestionFileServiceImpl implements QuestionFileService {
    private final BankQuestionService questions;
    private final QuestionFileCodec codec;

    @Override
    public byte[] template() {
        return codec.template();
    }

    @Override
    public byte[] codingTemplate() {
        return codec.codingTemplate();
    }

    @Override
    public byte[] export(QuestionFilter filter, String format) {
        boolean csv = "CSV".equalsIgnoreCase(format);
        if (!csv && !"EXCEL".equalsIgnoreCase(format)) {
            throw new BadRequestException("Supported export formats: CSV, EXCEL");
        }
        var rows = questions.export(filter).stream().map(codec::encode).toList();
        return codec.write(rows, csv, false);
    }
}
