package fa.training.assessmentservice.question;

import fa.training.assessmentservice.dto.*;
import fa.training.assessmentservice.enums.QuestionEnums.*;
import fa.training.assessmentservice.service.BankQuestionService;
import org.springframework.data.domain.*;
import java.math.BigDecimal;
import java.util.*;

final class QuestionFixtures {
    private QuestionFixtures() {}

    static QuestionOptionDTO option(String content, Boolean correct) {
        var dto = new QuestionOptionDTO();
        dto.setContent(content);
        dto.setIsCorrect(correct);
        return dto;
    }

    static QuestionBankDTO bankRequest(String code, String name, String description, Long expected) {
        var dto = new QuestionBankDTO();
        dto.setName(name);
        dto.setDescription(description);
        dto.setExpectedLockVersion(expected);
        return dto;
    }

    static TagGroupDTO groupRequest(String code, String name, TagCategory category, Long expected) {
        var dto = new TagGroupDTO();
        dto.setName(name);
        dto.setCategory(category);
        dto.setExpectedLockVersion(expected);
        return dto;
    }

    static TagDTO tagRequest(UUID groupId, String name, Long expected) {
        var dto = new TagDTO();
        dto.setGroupId(groupId);
        dto.setName(name);
        dto.setExpectedLockVersion(expected);
        return dto;
    }

    static QuestionDTO question(UUID bankId, String code, QuestionType type, QuizType quizType, Difficulty difficulty,
            String content, String explanation, BigDecimal points, Integer duration, Integer minWords, Integer maxWords,
            UUID rubricId, List<QuestionOptionDTO> options, Long expected) {
        var dto = new QuestionDTO();
        dto.setBankId(bankId);
        dto.setType(type);
        dto.setQuizType(quizType);
        dto.setDifficulty(difficulty);
        dto.setContent(content);
        dto.setExplanation(explanation);
        dto.setPoints(points);
        dto.setEstimatedDurationSeconds(duration);
        dto.setMinWords(minWords);
        dto.setMaxWords(maxWords);
        dto.setRubricId(rubricId);
        dto.setOptions(options);
        dto.setExpectedLockVersion(expected);
        return dto;
    }

    static Page<QuestionDTO> list(BankQuestionService service, QuestionFilter filter, Pageable pageable) {
        return service.getAll(pageable, filter.getSearch(), filter);
    }
}
