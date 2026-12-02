package fa.training.userservice.system.dashboard;

import fa.training.userservice.exception.ResourceNotFoundException;
import fa.training.userservice.usermanagement.managedtrainee.CourseQueryClient;
import fa.training.userservice.usermanagement.rbac.skill.Skill;
import fa.training.userservice.usermanagement.rbac.skill.SkillRepository;
import fa.training.userservice.usermanagement.rbac.trainee.Trainee;
import fa.training.userservice.usermanagement.rbac.trainee.TraineeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TraineeSkillInsightService {

    private final TraineeRepository traineeRepository;
    private final SkillRepository skillRepository;
    private final TraineeSkillInsightAccessPolicy accessPolicy;
    private final TraineeSkillInsightRuleEngine ruleEngine;
    private final GeminiInsightNarrator geminiInsightNarrator;
    private final CourseQueryClient courseQueryClient;

    public TraineeSkillInsightResponse getTraineeSkillInsights(Long traineeId) {
        Trainee trainee = traineeRepository.findById(traineeId)
                .orElseThrow(() -> new ResourceNotFoundException("Trainee", "id", traineeId));
        if (!accessPolicy.canRead(trainee)) {
            throw new ResourceNotFoundException("Trainee", "id", traineeId);
        }
        return buildInsights(trainee);
    }

    public TraineeSkillInsightResponse getOwnSkillInsights(Long currentUserId) {
        Trainee trainee = traineeRepository.findByUserId(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Trainee", "userId", currentUserId));
        return buildInsights(trainee);
    }

    private TraineeSkillInsightResponse buildInsights(Trainee trainee) {
        CourseQueryClient.TraineeEngagementSummary engagement = courseQueryClient.findTraineeEngagement(trainee.getId());
        List<String> declaredSkills = trainee.getSkills().stream()
                .filter(skill -> Boolean.TRUE.equals(skill.getIsActive()))
                .map(Skill::getCode)
                .filter(code -> code != null && !code.isBlank())
                .map(code -> code.trim().toUpperCase())
                .sorted()
                .toList();

        List<String> targetSkills = engagement.targetSkills().stream()
                .map(CourseQueryClient.TargetSkillInfo::code)
                .filter(code -> code != null && !code.isBlank())
                .map(code -> code.trim().toUpperCase())
                .distinct()
                .sorted()
                .toList();

        Set<String> declaredSkillSet = Set.copyOf(declaredSkills);
        List<String> missingTargetSkills = targetSkills.stream()
                .filter(targetSkill -> !declaredSkillSet.contains(targetSkill))
                .toList();

        TraineeSkillMetrics metrics = new TraineeSkillMetrics(
                trainee.getId(),
                trainee.getTraineeCode(),
                engagement.activeEnrollmentCount(),
                engagement.attendanceRecordCount(),
                engagement.attendanceRate(),
                declaredSkills,
                targetSkills,
                missingTargetSkills,
                LocalDate.now()
        );

        List<DashboardInsight> insights = ruleEngine.evaluate(metrics);
        List<Map<String, String>> missingTargetGroups = getMissingTargetGroups(engagement.targetSkills(), missingTargetSkills);

        if (!missingTargetGroups.isEmpty()) {
            List<Map<String, String>> availableSkills = skillRepository.findByIsActiveTrue().stream()
                    .map(this::toSkillCatalogEntry)
                    .toList();
            var aiResult = geminiInsightNarrator.recommendTraineeSkills(
                    missingTargetGroups, metrics.declaredSkillCodes(), availableSkills);

            return aiResult
                    .map(result -> new TraineeSkillInsightResponse(
                            metrics,
                            insights,
                            result.narrative(),
                            InsightSource.GEMINI,
                            LocalDateTime.now(),
                            result.recommendedSkillCodes()))
                    .orElseGet(() -> new TraineeSkillInsightResponse(
                            metrics, insights, fallbackNarrative(insights), InsightSource.RULE_ENGINE, LocalDateTime.now()));
        }

        return geminiInsightNarrator.narrate(metrics, insights)
                .map(narrative -> new TraineeSkillInsightResponse(
                        metrics, insights, narrative, InsightSource.GEMINI, LocalDateTime.now()))
                .orElseGet(() -> new TraineeSkillInsightResponse(
                        metrics, insights, fallbackNarrative(insights), InsightSource.RULE_ENGINE, LocalDateTime.now()));
    }

    private List<Map<String, String>> getMissingTargetGroups(
            List<CourseQueryClient.TargetSkillInfo> targetSkills,
            List<String> missingTargetSkillCodes
    ) {
        Set<String> missingCodes = Set.copyOf(missingTargetSkillCodes);
        Map<String, Map<String, String>> targetGroups = new LinkedHashMap<>();
        for (var group : targetSkills) {
            if (group.code() == null || group.code().isBlank()) {
                continue;
            }
            String code = group.code().trim().toUpperCase();
            if (missingCodes.contains(code)) {
                targetGroups.putIfAbsent(code, Map.of(
                        "code", code,
                        "name", group.name() == null ? "" : group.name().trim()
                ));
            }
        }
        return List.copyOf(targetGroups.values());
    }

    private Map<String, String> toSkillCatalogEntry(Skill skill) {
        String category = skill.getCategory() == null || skill.getCategory().getName() == null
                ? ""
                : skill.getCategory().getName();
        return Map.of(
                "code", skill.getCode(),
                "name", skill.getName(),
                "category", category
        );
    }

    private String fallbackNarrative(List<DashboardInsight> insights) {
        return insights.stream()
                .max(Comparator.comparing(DashboardInsight::severity))
                .orElseThrow()
                .reason();
    }
}
