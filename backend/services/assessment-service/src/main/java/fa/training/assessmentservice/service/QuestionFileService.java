package fa.training.assessmentservice.service;

import fa.training.assessmentservice.dto.QuestionFilter;

public interface QuestionFileService {
    byte[] template();
    byte[] codingTemplate();
    byte[] export(QuestionFilter filter, String format);
}
