package org.example.gradingservice;

import java.util.Optional;
import java.util.UUID;
import org.example.gradingservice.domain.ReviewAssignment;
import org.example.gradingservice.dto.ReviewActor;
import org.example.gradingservice.dto.ReviewAnswerContent;
import org.example.gradingservice.enums.ReviewAnswerType;
import org.example.gradingservice.enums.ReviewType;
import org.example.gradingservice.exception.ResourceNotFoundException;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.example.gradingservice.helper.ReviewEligibilityGuard;
import org.example.gradingservice.helper.ReviewQueryValidator;
import org.example.gradingservice.mapper.ReviewQueryMapper;
import org.example.gradingservice.repository.ReviewAssignmentRepository;
import org.example.gradingservice.service.ReviewActorProvider;
import org.example.gradingservice.service.ReviewAnswerProvider;
import org.example.gradingservice.service.impl.ReviewQueryServiceImpl;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

class ReviewQueryServiceTest {
    private final ReviewAssignmentRepository repository = mock(ReviewAssignmentRepository.class);
    private final ReviewActorProvider actors = mock(ReviewActorProvider.class);
    private final ReviewAnswerProvider answers = mock(ReviewAnswerProvider.class);
    private final ReviewEligibilityGuard eligibility = mock(ReviewEligibilityGuard.class);
    private final ReviewQueryServiceImpl service = new ReviewQueryServiceImpl(eligibility, repository, actors, answers,
            new ReviewQueryValidator(), new ReviewQueryMapper());

    @Test
    void outOfScopeRequestNeverLoadsAnswerContent() {
        ReviewActor actor = new ReviewActor(1L, UUID.randomUUID());
        UUID id = UUID.randomUUID();
        when(actors.currentReviewer()).thenReturn(actor);
        when(repository.findByIdAndTenantIdAndReviewerIdAndIsActiveTrue(id, actor.getTenantId(), actor.getReviewerId()))
                .thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.getSubmission(id)).isInstanceOf(ResourceNotFoundException.class);
        verifyNoInteractions(answers);
    }

    @Test
    void revokedEligibilityBlocksContentBeforeCallingAnswerSource() {
        ReviewActor actor = new ReviewActor(1L, UUID.randomUUID());
        ReviewAssignment assignment = new ReviewAssignment();
        assignment.setId(UUID.randomUUID());
        when(actors.currentReviewer()).thenReturn(actor);
        when(repository.findByIdAndTenantIdAndReviewerIdAndIsActiveTrue(assignment.getId(), actor.getTenantId(), actor.getReviewerId()))
                .thenReturn(Optional.of(assignment));
        doThrow(new AccessDeniedException("Ineligible")).when(eligibility).requireEligible(assignment);
        assertThatThrownBy(() -> service.getSubmission(assignment.getId())).isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(answers);
    }

    @Test
    void refusesMismatchedTenantFromAnswerAdapter() {
        ReviewActor actor = new ReviewActor(1L, UUID.randomUUID());
        ReviewAssignment assignment = new ReviewAssignment();
        assignment.setId(UUID.randomUUID());
        assignment.setTenantId(actor.getTenantId());
        assignment.setReviewerId(actor.getReviewerId());
        assignment.setOwnerId(actor.getReviewerId());
        assignment.setAnswerId(UUID.randomUUID());
        assignment.setType(ReviewType.SELF);
        assignment.setAnswerType(ReviewAnswerType.ESSAY);
        when(actors.currentReviewer()).thenReturn(actor);
        when(repository.findByIdAndTenantIdAndReviewerIdAndIsActiveTrue(assignment.getId(), actor.getTenantId(), actor.getReviewerId()))
                .thenReturn(Optional.of(assignment));
        when(answers.load(actor.getTenantId(), assignment.getAnswerId())).thenReturn(new ReviewAnswerContent(
                2L, assignment.getAnswerId(), actor.getReviewerId(), ReviewAnswerType.ESSAY, "Question", "Answer", null));
        assertThatThrownBy(() -> service.getSubmission(assignment.getId()))
                .isInstanceOf(ReviewIntegrationUnavailableException.class);
    }
}
