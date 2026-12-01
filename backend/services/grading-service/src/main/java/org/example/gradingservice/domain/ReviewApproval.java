package org.example.gradingservice.domain;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;
/** One immutable, final instructor decision. Original answer reviews are never overwritten. */
@Entity @Getter @Setter
@Table(name="review_approvals", uniqueConstraints=@UniqueConstraint(name="uk_review_approval_assignment", columnNames={"tenant_id","assignment_id"}))
public class ReviewApproval {
    @Id private UUID id;
    @Column(nullable=false, updatable=false) private Long tenantId;
    @Column(nullable=false, updatable=false) private UUID assignmentId;
    @Column(nullable=false, updatable=false) private UUID instructorId;
    @Column(nullable=false, updatable=false) private Instant approvedAt;
    @Column(nullable=false, updatable=false) private long assignmentVersion;
    @Column(nullable=false, updatable=false, columnDefinition="text") private String reason;
    @Column(nullable=false, updatable=false, columnDefinition="text") private String resultsJson;
    @Column(updatable=false) private UUID aiDraftId;
}
