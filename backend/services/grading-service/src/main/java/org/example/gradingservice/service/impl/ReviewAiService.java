package org.example.gradingservice.service.impl;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.dto.*;
import org.example.gradingservice.enums.ReviewPermission;
import org.example.gradingservice.helper.*;
import org.example.gradingservice.config.GeminiReviewProperties;
import org.example.gradingservice.exception.ReviewConflictException;
import org.example.gradingservice.repository.ReviewAiDraftRepository;
import org.example.gradingservice.domain.ReviewAiDraft;
import org.example.gradingservice.service.ReviewActorProvider;
import org.springframework.stereotype.Service;
@Service @RequiredArgsConstructor
public class ReviewAiService {
    private final SubmissionReviewWorkflowService workflow;
    private final ReviewActorProvider actors;
    private final ReviewPermissionGuard permissions;
    private final ReviewBatchValidator batches;
    private final GeminiReviewClient gemini;
    private final GeminiReviewProperties properties;
    private final ReviewAiDraftStore store;
    private final ReviewAiDraftRepository drafts;
    // Deliberately no transaction around the remote request.
    public ReviewAiProposal generate(UUID assignment,UUID request,boolean instructor) {
        ReviewActor actor = actors.currentReviewer();
        permissions.require(actor,instructor ? ReviewPermission.MODERATE : ReviewPermission.SUBMIT,null);
        SubmissionReviewFormResponse form = editable(assignment,instructor);
        if (!instructor) permissions.require(actor,ReviewPermission.MODERATE,form.getAssessmentId());
        ReviewAiDraft existing = drafts.findByTenantIdAndActorIdAndRequestId(actor.getTenantId(),actor.getReviewerId(),request).orElse(null);
        if (existing != null) {
            if (!assignment.equals(existing.getAssignmentId())) throw new ReviewConflictException("AI request ID belongs to another assignment");
            return store.response(existing);
        }
        String hash = store.hash(form);
        SubmitSubmissionReviewRequest proposal = gemini.generate(form);
        batches.validate(form,proposal);
        return workflow.saveAiProposal(assignment,request,hash,properties.getModel(),proposal,instructor);
    }
    private SubmissionReviewFormResponse editable(UUID assignment,boolean instructor) {
        if (instructor) {
            InstructorReviewResponse response = workflow.instructorForm(assignment);
            if (!response.isCanApprove()) throw new ReviewConflictException("Only pending completed student reviews can use instructor AI assistance");
            return response.getForm();
        }
        SubmissionReviewFormResponse form = workflow.form(assignment);
        if (form.getType() != org.example.gradingservice.enums.ReviewType.INSTRUCTOR)
            throw new org.springframework.security.access.AccessDeniedException("Students must grade manually; AI is available to instructors only");
        if (form.getAnswers().stream().filter(SubmissionReviewFormResponse.Answer::isReviewable)
                .anyMatch(answer -> answer.getRubric() == null || !answer.getRubric().isCanSubmit()))
            throw new ReviewConflictException("AI assistance requires an open, unsubmitted assignment");
        return form;
    }
}
