package fa.training.userservice.system.dashboard;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Uses Gemini for trainee skill dashboard narratives and skill recommendations.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class GeminiInsightNarrator {

    private static final int MAX_NARRATIVE_LENGTH = 600;
    private static final String TRAINEE_INSIGHT_LANGUAGE = "English";

    private final DashboardGeminiProperties dashboardGeminiProperties;
    private final ObjectMapper objectMapper;

    public Optional<String> narrate(TraineeSkillMetrics metrics, List<DashboardInsight> insights) {
        return narrate("trainee skills", TRAINEE_INSIGHT_LANGUAGE, metrics, insights);
    }

    public Optional<TraineeSkillInsightAiResult> recommendTraineeSkills(
            List<Map<String, String>> missingTargetGroups,
            List<String> declaredSkillCodes,
            List<Map<String, String>> availableSkills
    ) {
        String apiKey = dashboardGeminiProperties.getApiKey();
        if (apiKey == null || apiKey.isBlank() || missingTargetGroups.isEmpty() || availableSkills.isEmpty()) {
            return Optional.empty();
        }

        String model = dashboardGeminiProperties.getModel();
        try {
            String url = String.format("%s/models/%s:generateContent",
                    dashboardGeminiProperties.getBaseUrl(), model);
            String response = client().post()
                    .uri(url)
                    .header("x-goog-api-key", apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(buildSkillRecommendationRequest(missingTargetGroups, declaredSkillCodes, availableSkills))
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (request, responseError) -> {
                        throw new IllegalStateException("Gemini returned HTTP " + responseError.getStatusCode().value());
                    })
                    .body(String.class);
            return extractSkillRecommendations(response, availableSkills, declaredSkillCodes);
        } catch (Exception exception) {
            log.info("Gemini trainee skill recommendations unavailable for model {}; no skills recommended: {}",
                    model, exception.getMessage());
            return Optional.empty();
        }
    }

    private Optional<String> narrate(String insightScope, String outputLanguage, Object metrics, List<DashboardInsight> insights) {
        String apiKey = dashboardGeminiProperties.getApiKey();
        if (apiKey == null || apiKey.isBlank()) {
            return Optional.empty();
        }

        String model = dashboardGeminiProperties.getModel();
        try {
            String url = String.format("%s/models/%s:generateContent",
                    dashboardGeminiProperties.getBaseUrl(), model);
            String response = client().post()
                    .uri(url)
                    .header("x-goog-api-key", apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(buildRequest(insightScope, outputLanguage, metrics, insights))
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (request, responseError) -> {
                        throw new IllegalStateException("Gemini returned HTTP " + responseError.getStatusCode().value());
                    })
                    .body(String.class);
            return extractNarrative(response);
        } catch (Exception exception) {
            log.info("Gemini insight narration unavailable for model {}; using rule-based narrative: {}",
                    model, exception.getMessage());
            return Optional.empty();
        }
    }

    private RestClient client() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        int timeoutMillis = (int) Duration.ofSeconds(Math.max(5, dashboardGeminiProperties.getTimeoutSeconds())).toMillis();
        factory.setConnectTimeout(timeoutMillis);
        factory.setReadTimeout(timeoutMillis);
        return RestClient.builder()
                .requestFactory(factory)
                .build();
    }

    private Map<String, Object> buildRequest(String insightScope, String outputLanguage, Object metrics, List<DashboardInsight> insights) throws Exception {
        Map<String, Object> safeSnapshot = Map.of(
                "metrics", metrics,
                "ruleInsights", insights.stream().map(insight -> Map.of(
                        "severity", insight.severity().name(),
                        "title", insight.title(),
                        "reason", insight.reason(),
                        "advice", insight.advice(),
                        "evidence", insight.evidence(),
                        "suggestedActions", insight.suggestedActions()
                )).toList()
        );
        String systemInstruction = "You are a concise analytics assistant for " + insightScope + ". "
                + "Provide a brief 1-2 sentence summary in " + outputLanguage + " directly pointing out key missing skills or actions. "
                + "Keep it punchy, actionable, and under 40 words. Do not list raw rules or duplicate details already shown in UI cards.";

        return Map.of(
                "systemInstruction", Map.of("parts", List.of(Map.of("text", systemInstruction))),
                "contents", List.of(Map.of("parts", List.of(Map.of(
                        "text", objectMapper.writeValueAsString(safeSnapshot)
                )))),
                "generationConfig", Map.of(
                        "temperature", 0.2,
                        "maxOutputTokens", 220
                )
        );
    }

    private Map<String, Object> buildSkillRecommendationRequest(
            List<Map<String, String>> missingTargetGroups,
            List<String> declaredSkillCodes,
            List<Map<String, String>> availableSkills
    ) throws Exception {
        Map<String, Object> input = Map.of(
                "missingTargetTechnicalGroups", missingTargetGroups,
                "alreadyDeclaredSkillCodes", declaredSkillCodes,
                "availableSkills", availableSkills
        );
        String systemInstruction = "Recommend existing skills for missing training target technical groups. "
                + "Compare group codes and names semantically with each skill code, name, and category; the codes may use different naming conventions. "
                + "For example, an automation testing group may match an automation testing skill even when their codes differ. "
                + "Return only skill codes from availableSkills that are relevant and not already declared. "
                + "Do not invent codes. Return valid JSON only, in this exact shape: "
                + "{\"narrative\":\"brief explanation in English\",\"recommendedSkillCodes\":[\"CODE\"]}. "
                + "If no confident match exists, return an empty recommendedSkillCodes array.";

        return Map.of(
                "systemInstruction", Map.of("parts", List.of(Map.of("text", systemInstruction))),
                "contents", List.of(Map.of("parts", List.of(Map.of(
                        "text", objectMapper.writeValueAsString(input)
                )))),
                "generationConfig", Map.of(
                        "temperature", 0.1,
                        "maxOutputTokens", 180,
                        "responseMimeType", "application/json"
                )
        );
    }

    private Optional<TraineeSkillInsightAiResult> extractSkillRecommendations(
            String response,
            List<Map<String, String>> availableSkills,
            List<String> declaredSkillCodes
    ) throws Exception {
        if (response == null || response.isBlank()) {
            return Optional.empty();
        }

        JsonNode parts = objectMapper.readTree(response).path("candidates").path(0).path("content").path("parts");
        if (!parts.isArray()) {
            return Optional.empty();
        }

        StringBuilder text = new StringBuilder();
        for (JsonNode part : parts) {
            text.append(part.path("text").asText(""));
        }
        if (text.isEmpty()) {
            return Optional.empty();
        }

        JsonNode result = objectMapper.readTree(text.toString());
        String narrative = result.path("narrative").asText("").trim();
        JsonNode codes = result.path("recommendedSkillCodes");
        if (narrative.isBlank() || !codes.isArray()) {
            return Optional.empty();
        }

        Map<String, String> allowedCodes = availableSkills.stream()
                .filter(skill -> skill.get("code") != null)
                .collect(java.util.stream.Collectors.toMap(
                        skill -> skill.get("code").toUpperCase(),
                        skill -> skill.get("code"),
                        (first, ignored) -> first
                ));
        Set<String> declared = declaredSkillCodes.stream()
                .map(String::toUpperCase)
                .collect(java.util.stream.Collectors.toSet());
        Set<String> recommendations = new LinkedHashSet<>();
        for (JsonNode code : codes) {
            if (code.isTextual()) {
                String canonicalCode = allowedCodes.get(code.asText().trim().toUpperCase());
                if (canonicalCode != null && !declared.contains(canonicalCode.toUpperCase())) {
                    recommendations.add(canonicalCode);
                }
            }
        }

        return Optional.of(new TraineeSkillInsightAiResult(
                narrative.substring(0, Math.min(narrative.length(), MAX_NARRATIVE_LENGTH)),
                new ArrayList<>(recommendations)
        ));
    }

    private Optional<String> extractNarrative(String response) throws Exception {
        if (response == null || response.isBlank()) {
            return Optional.empty();
        }
        JsonNode root = objectMapper.readTree(response);
        JsonNode parts = root.path("candidates").path(0).path("content").path("parts");
        if (!parts.isArray()) {
            return Optional.empty();
        }
        StringBuilder narrative = new StringBuilder();
        for (JsonNode part : parts) {
            narrative.append(part.path("text").asText(""));
        }
        String trimmed = narrative.toString().trim();
        if (trimmed.isBlank()) {
            return Optional.empty();
        }
        return Optional.of(trimmed.substring(0, Math.min(trimmed.length(), MAX_NARRATIVE_LENGTH)));
    }
}
