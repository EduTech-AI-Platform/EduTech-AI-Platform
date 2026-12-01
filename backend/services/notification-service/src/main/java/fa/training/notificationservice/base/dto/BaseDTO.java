package fa.training.notificationservice.base.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.Column;
import lombok.Getter;
import lombok.Setter;
import org.springframework.data.annotation.CreatedBy;
import org.springframework.data.annotation.CreatedDate;

import java.time.Instant;
import java.util.UUID;

import static com.fasterxml.jackson.annotation.JsonProperty.Access.READ_ONLY;

@Getter
@Setter
public abstract class BaseDTO {

    private UUID id;

    @Column(name = "is_active")
    private Boolean isActive;

    @JsonProperty(access = READ_ONLY)
    @Column(name = "created_at")
    @CreatedDate
    private Instant createdAt;

    @JsonProperty(access = READ_ONLY)
    @Column(name = "updated_at")
    @CreatedDate
    private Instant updatedAt;

    @JsonProperty(access = READ_ONLY)
    @Column(name = "created_by")
    @CreatedBy
    private Long createdBy;

    @JsonProperty(access = READ_ONLY)
    @Column(name = "updated_by")
    @CreatedBy
    private Long updatedBy;
}

