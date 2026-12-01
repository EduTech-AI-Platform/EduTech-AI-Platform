package fa.training.assessmentservice.mapper;

import fa.training.assessmentservice.base.crud.mapper.*;
import fa.training.assessmentservice.domain.*;
import fa.training.assessmentservice.dto.*;
import org.mapstruct.*;
import java.util.*;

@Mapper(config = BaseMapperConfig.class)
public interface QuestionMapper extends BaseCrudMapper<Question, QuestionDTO> {
    @Override
    @IgnoreAuditFields
    @Mapping(target = "lockVersion", ignore = true)
    @Mapping(target = "isActive", ignore = true)
    @Mapping(target = "bank", ignore = true)
    @Mapping(target = "revisions", ignore = true)
    @Mapping(target = "currentRevisionNumber", ignore = true)
    @Mapping(target = "status", ignore = true)
    Question toEntity(QuestionDTO dto);

    @Override
    @IgnoreAuditFields
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    @Mapping(target = "lockVersion", ignore = true)
    @Mapping(target = "isActive", ignore = true)
    @Mapping(target = "bank", ignore = true)
    @Mapping(target = "revisions", ignore = true)
    @Mapping(target = "type", ignore = true)
    @Mapping(target = "currentRevisionNumber", ignore = true)
    @Mapping(target = "status", ignore = true)
    void update(@MappingTarget Question entity, QuestionDTO dto);

    @Override
    default QuestionDTO toResponse(Question entity) {
        return toRevisionResponse(entity.getCurrentRevision());
    }

    @Mapping(target = "id", source = "question.id")
    @Mapping(target = "bankId", source = "question.bank.id")
    @Mapping(target = "type", expression = "java(revision.getType() != null ? revision.getType() : revision.getQuestion().getType())")
    @Mapping(target = "difficulty", expression = "java(revision.getDifficulty() != null ? revision.getDifficulty() : revision.getQuestion().getDifficulty())")
    @Mapping(target = "status", source = "question.status")
    @Mapping(target = "lockVersion", source = "question.lockVersion")
    @Mapping(target = "isActive", source = "question.isActive")
    @Mapping(target = "createdAt", source = "question.createdAt")
    @Mapping(target = "createdBy", source = "question.createdBy")
    @Mapping(target = "updatedAt", source = "question.updatedAt")
    @Mapping(target = "updatedBy", source = "question.updatedBy")
    @Mapping(target = "contentFormat", expression = "java(revision.getContentFormat() == null ? \"TEXT\" : revision.getContentFormat())")
    @Mapping(target = "answer", source = "answer")
    @Mapping(target = "essayConfig", source = "essaySettings")
    @Mapping(target = "codingConfig", source = "codingSettings")
    QuestionDTO toRevisionResponse(QuestionRevision revision);

    @Mapping(target = "input", source = "inputData")
    CodingTestCaseDTO toTestCaseResponse(CodingTestCase entity);

    @Mapping(target = "inputData", source = "input")
    CodingTestCase toTestCaseEntity(CodingTestCaseDTO dto);

    @Mapping(target = "isCorrect", source = "correct")
    QuestionOptionDTO toOptionResponse(QuestionOption entity);

    @IgnoreAuditFields
    @BeanMapping(ignoreByDefault = true)
    @Mapping(target = "content", source = "content", qualifiedByName = "trimmed")
    @Mapping(target = "contentFormat", source = "contentFormat")
    @Mapping(target = "type", source = "type")
    @Mapping(target = "difficulty", source = "difficulty")
    @Mapping(target = "explanation", source = "explanation")
    @Mapping(target = "answer", source = "answer")
    @Mapping(target = "quizType", source = "quizType")
    @Mapping(target = "points", source = "points")
    @Mapping(target = "estimatedDurationSeconds", source = "estimatedDurationSeconds")
    @Mapping(target = "minWords", source = "minWords")
    @Mapping(target = "maxWords", source = "maxWords")
    @Mapping(target = "rubricId", source = "rubricId")
    QuestionRevision toRevisionEntity(QuestionDTO dto);

    @IgnoreAuditFields
    @BeanMapping(ignoreByDefault = true)
    @Mapping(target = "content", source = "content", qualifiedByName = "trimmed")
    @Mapping(target = "correct", source = "isCorrect")
    QuestionOption toOptionEntity(QuestionOptionDTO dto);

    @Named("trimmed")
    default String trimmed(String value) {
        return value == null ? null : value.strip();
    }
}
