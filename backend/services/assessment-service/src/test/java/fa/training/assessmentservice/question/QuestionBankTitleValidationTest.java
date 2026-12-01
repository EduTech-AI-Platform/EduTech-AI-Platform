package fa.training.assessmentservice.question;

import fa.training.assessmentservice.base.crud.spec.AutoSpecBuilder;
import fa.training.assessmentservice.enums.QuestionBankStatus;
import fa.training.assessmentservice.exception.BusinessValidationException;
import fa.training.assessmentservice.helper.QuestionRules;
import fa.training.assessmentservice.mapper.QuestionBankMapper;
import fa.training.assessmentservice.repository.QuestionBankRepository;
import fa.training.assessmentservice.repository.QuestionRepository;
import fa.training.assessmentservice.repository.TagRepository;
import fa.training.assessmentservice.service.impl.QuestionBankServiceImpl;
import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class QuestionBankTitleValidationTest {
    private final QuestionBankRepository repository = mock(QuestionBankRepository.class);
    private final QuestionBankServiceImpl service = new QuestionBankServiceImpl(
            mock(AutoSpecBuilder.class), repository, mock(QuestionBankMapper.class),
            new QuestionRules(), mock(TagRepository.class), mock(QuestionRepository.class));

    @Test
    void titleAvailabilityNormalizesCaseAndRepeatedWhitespace() {
        when(repository.existsByNormalizedNameAndStatusNot("japanese basics", QuestionBankStatus.DELETED)).thenReturn(true);

        boolean available = service.isTitleAvailable("  Japanese   Basics  ", null);

        assertFalse(available);
        verify(repository).existsByNormalizedNameAndStatusNot("japanese basics", QuestionBankStatus.DELETED);
    }

    @Test
    void titleAvailabilityExcludesCurrentBankWhenUpdating() {
        var currentBankId = UUID.randomUUID();
        when(repository.existsByNormalizedNameAndIdNotAndStatusNot(
                "japanese basics", currentBankId, QuestionBankStatus.DELETED)).thenReturn(false);

        boolean available = service.isTitleAvailable("Japanese Basics", currentBankId);

        assertTrue(available);
        verify(repository).existsByNormalizedNameAndIdNotAndStatusNot(
                "japanese basics", currentBankId, QuestionBankStatus.DELETED);
        verify(repository, never()).existsByNormalizedNameAndStatusNot(anyString(), any());
    }

    @Test
    void blankTitleIsRejectedWithTitleFieldError() {
        var exception = assertThrows(BusinessValidationException.class,
                () -> service.isTitleAvailable("  ", null));

        assertTrue(exception.getErrors().containsKey("title"));
        assertEquals("Enter a question bank title", exception.getErrors().get("title").get(0));
        verifyNoInteractions(repository);
    }

    @Test
    void titleLongerThanBankLimitIsRejectedBeforeRepositoryLookup() {
        var exception = assertThrows(BusinessValidationException.class,
                () -> service.isTitleAvailable("a".repeat(201), null));

        assertTrue(exception.getErrors().containsKey("title"));
        assertEquals("Title must not exceed 200 characters", exception.getErrors().get("title").get(0));
        verifyNoInteractions(repository);
    }
}
