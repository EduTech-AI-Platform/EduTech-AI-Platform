package fa.training.attemptservice.domain;

import fa.training.attemptservice.base.crud.domain.BaseEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Builder;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static lombok.AccessLevel.PRIVATE;

@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@Entity
@Table(
        name = "monitoring_configs",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_monitoring_config_assessment", columnNames = "assessment_id")
        }
)
public class MonitoringConfig extends BaseEntity {
    @Column(name = "assessment_id")
    UUID assessmentId;

    @Column(name = "is_enabled", nullable = false)
    Boolean enabled;

    @Column(name = "review_enabled", nullable = false)
    Boolean reviewEnabled;

    @Column(name = "notice_content", columnDefinition = "TEXT")
    String noticeContent;

    @Column(name = "responsible_user_id")
    UUID responsibleUserId;

    @Column(name = "review_time_limit_minutes")
    Integer reviewTimeLimitMinutes;

    @OneToMany(
            mappedBy = "config",
            cascade = CascadeType.ALL,
            orphanRemoval = true,
            fetch = FetchType.LAZY
    )
    @Builder.Default
    List<MonitoringRule> rules = new ArrayList<>();

    @OneToMany(
            mappedBy = "config",
            cascade = CascadeType.ALL,
            orphanRemoval = true,
            fetch = FetchType.LAZY
    )
    @Builder.Default
    List<MonitoringScopeGrant> permissions = new ArrayList<>();

    public void addRule(MonitoringRule rule) {
        rules.add(rule);
        rule.setConfig(this);
    }

    public void addPermission(MonitoringScopeGrant permission) {
        permissions.add(permission);
        permission.setConfig(this);
    }
}
