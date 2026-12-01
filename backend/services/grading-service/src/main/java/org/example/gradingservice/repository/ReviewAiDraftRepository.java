package org.example.gradingservice.repository;
import java.util.UUID;
import java.util.Optional;
import org.example.gradingservice.domain.ReviewAiDraft;
import org.springframework.data.jpa.repository.JpaRepository;
public interface ReviewAiDraftRepository extends JpaRepository<ReviewAiDraft,UUID> {
    Optional<ReviewAiDraft> findByTenantIdAndActorIdAndRequestId(Long tenantId,UUID actorId,UUID requestId);
}
