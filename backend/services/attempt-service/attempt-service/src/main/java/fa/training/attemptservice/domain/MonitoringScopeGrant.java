package fa.training.attemptservice.domain;


import fa.training.attemptservice.base.crud.domain.BaseEntity;
import fa.training.attemptservice.enums.MonitoringPermission;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.util.UUID;

import static lombok.AccessLevel.PRIVATE;

@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@Entity
@Table(name = "monitoring_scope_grants")
public class MonitoringScopeGrant extends BaseEntity {


    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "config_id", nullable = false)
    MonitoringConfig config;

    @Column(name = "user_id")
    UUID userId;

    @Enumerated(EnumType.STRING)
    @Column(name = "permission", nullable = false, length = 20)
    MonitoringPermission permission;

}
