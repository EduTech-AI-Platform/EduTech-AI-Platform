package org.example.gradingservice.service.impl;
import java.util.UUID;
import java.time.Instant;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.domain.ReviewAiDraft;
import org.example.gradingservice.dto.*;
import org.example.gradingservice.exception.ReviewConflictException;
import org.example.gradingservice.repository.ReviewAiDraftRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;
@Service @RequiredArgsConstructor
public class ReviewAiDraftStore {
    private final ReviewAiDraftRepository drafts;
    private final JsonMapper json;
    private final ReviewChangeRecorder changes;
    public String hash(SubmissionReviewFormResponse form) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(
                json.writeValueAsString(form.getAnswers()).getBytes(StandardCharsets.UTF_8))); }
        catch (java.security.NoSuchAlgorithmException error) { throw new IllegalStateException(error); }
    }
    public ReviewAiProposal response(ReviewAiDraft draft) {
        return new ReviewAiProposal(draft.getId(),json.readValue(draft.getProposalJson(),SubmitSubmissionReviewRequest.class));
    }
    @Transactional
    public ReviewAiProposal save(ReviewActor actor,UUID assignment,UUID request,String hash,String model,SubmitSubmissionReviewRequest proposal) {
        ReviewAiDraft existing = drafts.findByTenantIdAndActorIdAndRequestId(actor.getTenantId(),actor.getReviewerId(),request).orElse(null);
        if (existing != null) {
            if (!assignment.equals(existing.getAssignmentId())) throw new ReviewConflictException("AI request ID belongs to another assignment");
            return response(existing);
        }
        ReviewAiDraft draft = new ReviewAiDraft();
        draft.setId(UUID.randomUUID()); draft.setTenantId(actor.getTenantId()); draft.setActorId(actor.getReviewerId());
        draft.setAssignmentId(assignment); draft.setRequestId(request); draft.setCreatedAt(Instant.now());
        draft.setModel(model); draft.setFormHash(hash); draft.setProposalJson(json.writeValueAsString(proposal)); drafts.save(draft);
        changes.record(actor.getTenantId(),draft.getId(),actor.getReviewerId(),"AI_REVIEW_PROPOSED",null,
                Map.of("assignmentId",assignment,"model",model,"promptVersion","EXM012-1"),Map.of("draftId",draft.getId(),"assignmentId",assignment));
        return response(draft);
    }
    public void requireOwned(UUID id,ReviewActor actor,UUID assignment) {
        if (id == null) return;
        ReviewAiDraft draft = drafts.findById(id).orElseThrow(() -> new ReviewConflictException("AI proposal not found"));
        if (!actor.getTenantId().equals(draft.getTenantId()) || !actor.getReviewerId().equals(draft.getActorId())
                || !assignment.equals(draft.getAssignmentId())) throw new ReviewConflictException("AI proposal does not belong to this review");
    }
}
