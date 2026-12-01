package fa.training.attemptservice.service.impl;

import com.fasterxml.jackson.databind.JsonNode;
import fa.training.attemptservice.base.crud.domain.BaseCrudRepository;
import fa.training.attemptservice.base.crud.mapper.BaseCrudMapper;
import fa.training.attemptservice.base.crud.service.BaseCrudServiceImpl;
import fa.training.attemptservice.base.crud.spec.AutoSpecBuilder;
import fa.training.attemptservice.base.crud.validation.ValidationContext;
import fa.training.attemptservice.domain.MonitoringConfig;
import fa.training.attemptservice.domain.MonitoringRule;
import fa.training.attemptservice.domain.MonitoringScopeGrant;
import fa.training.attemptservice.dto.MonitoringConfigDTO;
import fa.training.attemptservice.dto.MonitoringConfigFilter;
import fa.training.attemptservice.dto.MonitoringRuleDTO;
import fa.training.attemptservice.dto.MonitoringScopeGrantDTO;
import fa.training.attemptservice.enums.AnomalyType;

import fa.training.attemptservice.exception.MonitoringConfigConflictException;
import fa.training.attemptservice.mapper.MonitoringConfigMapper;
import fa.training.attemptservice.mapper.MonitoringRuleMapper;
import fa.training.attemptservice.mapper.MonitoringScopeGrantMapper;
import fa.training.attemptservice.repository.MonitoringConfigRepository;
import fa.training.attemptservice.service.MonitoringConfigService;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

@Service
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class MonitoringConfigServiceImpl
        extends BaseCrudServiceImpl<
                MonitoringConfig,
                UUID,
                MonitoringConfigDTO,
                MonitoringConfigFilter
                >
        implements MonitoringConfigService {

    MonitoringConfigRepository monitoringConfigRepository;
    MonitoringConfigMapper monitoringConfigMapper;
    MonitoringRuleMapper monitoringRuleMapper;
    MonitoringScopeGrantMapper monitoringScopeGrantMapper;

    public MonitoringConfigServiceImpl(
            AutoSpecBuilder autoSpecBuilder,
            MonitoringConfigRepository monitoringConfigRepository,
            MonitoringConfigMapper monitoringConfigMapper,
            MonitoringRuleMapper monitoringRuleMapper,
            MonitoringScopeGrantMapper monitoringScopeGrantMapper
    ) {
        super(autoSpecBuilder);
        this.monitoringConfigRepository = monitoringConfigRepository;
        this.monitoringConfigMapper = monitoringConfigMapper;
        this.monitoringRuleMapper = monitoringRuleMapper;
        this.monitoringScopeGrantMapper = monitoringScopeGrantMapper;
    }

    @Override
    protected BaseCrudRepository<MonitoringConfig, UUID> getRepository() {
        return monitoringConfigRepository;
    }

    @Override
    protected BaseCrudMapper<MonitoringConfig, MonitoringConfigDTO> getMapper() {
        return monitoringConfigMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"noticeContent"};
    }

    @Override
    @Transactional
    protected void beforeCreate(
            MonitoringConfig entity,
            MonitoringConfigDTO request,
            ValidationContext context
    ) {
        validateScope(request, context);
        validateMonitoringSettings(request, context);
        validateRules(request, context);
        validatePermissions(request, context);

        if (context.hasErrors()) {
            return;
        }

        if (request.getAssessmentId() != null
                && monitoringConfigRepository.existsByAssessmentId(request.getAssessmentId())) {
            throw new MonitoringConfigConflictException(
                    "A monitoring config already exists for this assessment"
            );
        }

        if (request.getRules() != null) {
            for (MonitoringRuleDTO ruleDTO : request.getRules()) {
                MonitoringRule rule = monitoringRuleMapper.toEntity(ruleDTO);
                entity.addRule(rule);
            }
        }

        if (request.getPermissions() != null) {
            for (MonitoringScopeGrantDTO permissionDTO : request.getPermissions()) {
                MonitoringScopeGrant permission =
                        monitoringScopeGrantMapper.toEntity(permissionDTO);
                entity.addPermission(permission);
            }
        }
    }

    @Override
    @Transactional
    protected void beforeUpdate(
            MonitoringConfig entity,
            MonitoringConfigDTO request,
            ValidationContext context
    ) {
        validateScope(request, context);
        validateMonitoringSettings(request, context);
        validateRules(request, context);
        validatePermissions(request, context);

        if (context.hasErrors()) {
            return;
        }

        if (monitoringConfigRepository.existsByAssessmentIdAndIdNot(
                request.getAssessmentId(), entity.getId())) {
            throw new MonitoringConfigConflictException(
                    "A monitoring config already exists for this assessment"
            );
        }

        entity.getRules().clear();
        if (request.getRules() != null) {
            for (MonitoringRuleDTO ruleDTO : request.getRules()) {
                entity.addRule(monitoringRuleMapper.toEntity(ruleDTO));
            }
        }

        entity.getPermissions().clear();
        if (request.getPermissions() != null) {
            for (MonitoringScopeGrantDTO permissionDTO : request.getPermissions()) {
                entity.addPermission(monitoringScopeGrantMapper.toEntity(permissionDTO));
            }
        }
    }

    private void validateScope(
            MonitoringConfigDTO request,
            ValidationContext context
    ) {
        if (request.getAssessmentId() == null) {
            context.add(
                    "assessmentId",
                    "assessmentId is required"
            );
        }
    }

    private void validateMonitoringSettings(
            MonitoringConfigDTO request,
            ValidationContext context
    ) {
        if (!Boolean.TRUE.equals(request.getEnabled())) {
            return;
        }

        if (request.getResponsibleUserId() == null) {
            context.add(
                    "responsibleUserId",
                    "responsibleUserId is required when monitoring is enabled"
            );
        }

        if (Boolean.TRUE.equals(request.getReviewEnabled())
                && (request.getReviewTimeLimitMinutes() == null
                || request.getReviewTimeLimitMinutes() < 1)) {
            context.add(
                    "reviewTimeLimitMinutes",
                    "Review time limit must be at least 1 minute when review is enabled"
            );
        }
    }

    private void validateRules(
            MonitoringConfigDTO request,
            ValidationContext context
    ) {
        if (request.getRules() == null) {
            return;
        }

        Set<AnomalyType> anomalyTypes = new HashSet<>();
        boolean hasEnabledRule = false;

        for (int index = 0; index < request.getRules().size(); index++) {
            MonitoringRuleDTO rule = request.getRules().get(index);

            if (rule.getAnomalyType() == null) {
                context.add(
                        "rules[" + index + "].anomalyType",
                        "Anomaly type is required"
                );
                continue;
            }

            if (!anomalyTypes.add(rule.getAnomalyType())) {
                context.add(
                        "rules[" + index + "].anomalyType",
                        "Anomaly type must not be duplicated"
                );
            }

            if (Boolean.TRUE.equals(rule.getEnabled())) {
                hasEnabledRule = true;
                validateRuleParameters(rule.getParameters(), index, context);
            }
        }

        if (Boolean.TRUE.equals(request.getEnabled()) && !hasEnabledRule) {
            context.add(
                    "rules",
                    "At least one enabled rule is required when monitoring is enabled"
            );
        }
    }

    private void validateRuleParameters(
            JsonNode parameters,
            int index,
            ValidationContext context
    ) {
        if (parameters == null || !parameters.isObject()) {
            context.add(
                    "rules[" + index + "].parameters",
                    "Parameters must be a JSON object for an enabled rule"
            );
            return;
        }

        validatePositiveInteger(
                parameters,
                "switchCountThreshold",
                index,
                context
        );
        validatePositiveInteger(
                parameters,
                "awayDurationThresholdSeconds",
                index,
                context
        );
    }

    private void validatePositiveInteger(
            JsonNode parameters,
            String property,
            int index,
            ValidationContext context
    ) {
        JsonNode value = parameters.get(property);

        if (value != null && (!value.canConvertToInt() || value.intValue() < 1)) {
            context.add(
                    "rules[" + index + "].parameters." + property,
                    property + " must be a positive integer"
            );
        }
    }

    private void validatePermissions(
            MonitoringConfigDTO request,
            ValidationContext context
    ) {
        if (request.getPermissions() == null) {
            return;
        }

        for (int index = 0; index < request.getPermissions().size(); index++) {
            MonitoringScopeGrantDTO grant = request.getPermissions().get(index);

            if (grant.getUserId() == null) {
                context.add(
                        "permissions[" + index + "].userId",
                        "userId is required for a permission"
                );
            }

            if (grant.getPermission() == null) {
                context.add(
                        "permissions[" + index + "].permission",
                        "Permission is required"
                );
            }
        }
    }
}
