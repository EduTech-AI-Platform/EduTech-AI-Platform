package org.example.gradingservice.domain;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;
@Entity @Getter @Setter
@Table(name="review_ai_drafts",uniqueConstraints=@UniqueConstraint(name="uk_review_ai_request",columnNames={"tenant_id","actor_id","request_id"}))
public class ReviewAiDraft {
    @Id private UUID id;
    @Column(nullable=false,updatable=false) private Long tenantId;
    @Column(nullable=false,updatable=false) private UUID actorId;
    @Column(nullable=false,updatable=false) private UUID assignmentId;
    @Column(nullable=false,updatable=false) private UUID requestId;
    @Column(nullable=false,updatable=false) private Instant createdAt;
    @Column(nullable=false,updatable=false) private String model;
    @Column(nullable=false,updatable=false) private String formHash;
    @Column(nullable=false,updatable=false,columnDefinition="text") private String proposalJson;
}
