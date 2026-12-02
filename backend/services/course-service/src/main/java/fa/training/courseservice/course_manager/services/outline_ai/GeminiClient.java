package fa.training.courseservice.course_manager.services.outline_ai;

import fa.training.courseservice.course_manager.config.AiOutlineProperties;
import fa.training.courseservice.course_manager.dtos.responses.TopicOutlineChapterPreviewDTO;
import fa.training.courseservice.course_manager.entites.DeliveryType;
import fa.training.courseservice.course_manager.entites.TopicAssessment;
import fa.training.courseservice.course_manager.entites.TrainingFormat;
import fa.training.courseservice.exception.AiBadGatewayException;
import fa.training.courseservice.exception.AiServiceUnavailableException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Component
public class GeminiClient implements AiOutlineGenerator {

    private final AiOutlineProperties properties;
    private final ObjectMapper objectMapper;
    private final RestClient restClient;

    public GeminiClient(AiOutlineProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        int timeoutMillis = (int) Duration.ofSeconds(
                Math.max(5, properties.getGemini().getTimeoutSeconds())
        ).toMillis();
        factory.setConnectTimeout(10000);
        factory.setReadTimeout(timeoutMillis);

        this.restClient = RestClient.builder()
                .requestFactory(factory)
                .build();
    }

    @Override
    public List<TopicOutlineChapterPreviewDTO> generateOutline(AiPromptContext context) {
        String apiKey = properties.getGemini().getApiKey();
        if (apiKey == null || apiKey.trim().isEmpty()) {
            throw new AiServiceUnavailableException("AI service chưa được cấu hình");
        }

        Map<String, Object> requestBody = buildRequestBody(context);

        // First attempt
        try {
            return executeCallAndParse(requestBody, apiKey);
        } catch (Exception firstEx) {
            log.warn("Gemini outline generation first attempt failed: {}. Retrying once...", firstEx.getMessage());
            try {
                return executeCallAndParse(requestBody, apiKey);
            } catch (Exception retryEx) {
                log.error("Gemini outline generation retry failed: {}", retryEx.getMessage());
                if (retryEx instanceof AiServiceUnavailableException) {
                    throw (AiServiceUnavailableException) retryEx;
                }
                if (retryEx instanceof AiBadGatewayException) {
                    throw (AiBadGatewayException) retryEx;
                }
                throw new AiBadGatewayException("AI trả dữ liệu không hợp lệ, vui lòng thử lại");
            }
        }
    }

    protected List<TopicOutlineChapterPreviewDTO> executeCallAndParse(Map<String, Object> requestBody, String apiKey) {
        String baseUrl = properties.getGemini().getBaseUrl();
        String model = properties.getGemini().getModel();
        String url = String.format("%s/models/%s:generateContent", baseUrl, model);

        String responseString = restClient.post()
                .uri(url)
                .header("x-goog-api-key", apiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(requestBody)
                .retrieve()
                .onStatus(HttpStatusCode::is4xxClientError, (req, res) -> {
                    int statusCode = res.getStatusCode().value();
                    log.warn("Gemini client returned 4xx status: {}", statusCode);
                    if (statusCode == 429) {
                        throw new AiBadGatewayException("AI service is currently rate limited, please try again later");
                    }
                    throw new AiBadGatewayException("AI request rejected by provider (status " + statusCode + ")");
                })
                .onStatus(HttpStatusCode::is5xxServerError, (req, res) -> {
                    int statusCode = res.getStatusCode().value();
                    log.error("Gemini client returned 5xx status: {}", statusCode);
                    throw new AiBadGatewayException("AI provider internal error (status " + statusCode + ")");
                })
                .body(String.class);

        return parseGeminiResponse(responseString);
    }

    private List<TopicOutlineChapterPreviewDTO> parseGeminiResponse(String responseJson) {
        if (responseJson == null || responseJson.isBlank()) {
            throw new IllegalStateException("Empty response from Gemini API");
        }

        try {
            JsonNode rootNode = objectMapper.readTree(responseJson);
            JsonNode candidates = rootNode.path("candidates");
            if (!candidates.isArray() || candidates.isEmpty()) {
                throw new IllegalStateException("Gemini response contains no candidates");
            }

            JsonNode candidate = candidates.get(0);
            String finishReason = candidate.path("finishReason").asText("");
            if (!finishReason.isBlank() && !"STOP".equalsIgnoreCase(finishReason)) {
                log.warn("Gemini candidate finishReason is not STOP: {}", finishReason);
                throw new IllegalStateException("Gemini generation terminated unexpectedly: " + finishReason);
            }

            JsonNode parts = candidate.path("content").path("parts");
            if (!parts.isArray() || parts.isEmpty()) {
                throw new IllegalStateException("Gemini candidate contains no parts");
            }

            String text = parts.get(0).path("text").asText();
            if (text == null || text.isBlank()) {
                throw new IllegalStateException("Gemini response part contains empty text");
            }

            text = text.trim();
            if (text.startsWith("```json")) {
                text = text.substring(7);
            } else if (text.startsWith("```")) {
                text = text.substring(3);
            }
            if (text.endsWith("```")) {
                text = text.substring(0, text.length() - 3);
            }
            text = text.trim();

            JsonNode parsedOutlineNode = objectMapper.readTree(text);
            JsonNode chaptersNode = parsedOutlineNode.path("chapters");
            if (!chaptersNode.isArray()) {
                throw new IllegalStateException("Parsed JSON missing 'chapters' array");
            }

            return objectMapper.convertValue(
                    chaptersNode,
                    new TypeReference<List<TopicOutlineChapterPreviewDTO>>() {}
            );
        } catch (Exception ex) {
            log.debug("Failed parsing Gemini JSON response", ex);
            throw new RuntimeException("Failed to parse Gemini output: " + ex.getMessage(), ex);
        }
    }

    private Map<String, Object> buildRequestBody(AiPromptContext context) {
        String systemText = formatSystemInstruction(context);
        String userText = formatUserContent(context);

        List<String> deliveryCodes = context.getAllowedDeliveryTypes().stream()
                .map(DeliveryType::getCode)
                .filter(Objects::nonNull)
                .distinct()
                .toList();

        List<String> formatCodes = context.getAllowedTrainingFormats().stream()
                .map(TrainingFormat::getCode)
                .filter(Objects::nonNull)
                .distinct()
                .toList();

        Map<String, Object> responseSchema = buildDynamicResponseSchema(deliveryCodes, formatCodes);

        Map<String, Object> generationConfig = new HashMap<>();
        generationConfig.put("responseMimeType", "application/json");
        generationConfig.put("responseSchema", responseSchema);
        generationConfig.put("temperature", 0.4);

        Map<String, Object> request = new HashMap<>();
        request.put("systemInstruction", Map.of(
                "parts", List.of(Map.of("text", systemText))
        ));
        request.put("contents", List.of(
                Map.of("parts", List.of(Map.of("text", userText)))
        ));
        request.put("generationConfig", generationConfig);

        return request;
    }

    private String formatSystemInstruction(AiPromptContext context) {
        return AiOutlinePromptConstants.SYSTEM_INSTRUCTION_TEMPLATE
                .replace("{minChapters}", String.valueOf(Math.max(1, context.getMinChapters())))
                .replace("{maxChapters}", String.valueOf(context.getMaxChapters()))
                .replace("{maxSessions}", String.valueOf(context.getMaxSessions()))
                .replace("{maxActivities}", String.valueOf(context.getMaxActivities()))
                .replace("{minMinutes}", String.valueOf(context.getMinMinutes()))
                .replace("{maxMinutes}", String.valueOf(context.getMaxMinutes()));
    }

    private String formatUserContent(AiPromptContext context) {
        String deliveryTypesStr = context.getAllowedDeliveryTypes().stream()
                .map(dt -> dt.getCode() + " - " + dt.getName() + (dt.getDescription() != null ? " (" + dt.getDescription() + ")" : ""))
                .collect(Collectors.joining("; "));

        String formatTypesStr = context.getAllowedTrainingFormats().stream()
                .map(tf -> tf.getCode() + " - " + tf.getName())
                .collect(Collectors.joining("; "));

        String assessmentSchemeStr;
        if (context.getAssessments() == null || context.getAssessments().isEmpty()) {
            assessmentSchemeStr = "none";
        } else {
            assessmentSchemeStr = context.getAssessments().stream()
                    .map(ta -> {
                        String typeName = ta.getAssessmentType() != null ? ta.getAssessmentType().getName() : "Assessment";
                        return typeName + " (qty: " + ta.getQuantity() + ", weight: " + ta.getWeightPercent() + "%"
                                + (ta.getNote() != null && !ta.getNote().isBlank() ? ", note: " + ta.getNote() : "") + ")";
                    })
                    .collect(Collectors.joining("; "));
        }

        String specialRequestStr = (context.getSpecialRequest() != null && !context.getSpecialRequest().isBlank())
                ? context.getSpecialRequest().trim()
                : "none";

        String topicDesc = (context.getTopicDescription() != null && !context.getTopicDescription().isBlank())
                ? context.getTopicDescription().trim()
                : "none";

        String existingOutline = (context.getExistingOutlineSummary() != null && !context.getExistingOutlineSummary().isBlank())
                ? context.getExistingOutlineSummary().trim()
                : "none";

        String targetMinutes = context.getTargetTotalMinutes() != null
                ? String.valueOf(context.getTargetTotalMinutes())
                : "none";

        return AiOutlinePromptConstants.USER_CONTENT_TEMPLATE
                .replace("{topicName}", String.valueOf(context.getTopicName()))
                .replace("{topicCode}", String.valueOf(context.getTopicCode()))
                .replace("{technicalGroup}", context.getTechnicalGroup() != null ? context.getTechnicalGroup() : "none")
                .replace("{deliveryTypes}", deliveryTypesStr.isBlank() ? "none" : deliveryTypesStr)
                .replace("{trainingFormats}", formatTypesStr.isBlank() ? "none" : formatTypesStr)
                .replace("{assessmentScheme}", assessmentSchemeStr)
                .replace("{topicDescription}", topicDesc)
                .replace("{targetTotalMinutes}", targetMinutes)
                .replace("{existingOutline}", existingOutline)
                .replace("{specialRequest}", specialRequestStr);
    }

    private Map<String, Object> buildDynamicResponseSchema(List<String> deliveryCodes, List<String> formatCodes) {
        Map<String, Object> activityProps = new LinkedHashMap<>();
        activityProps.put("content", Map.of("type", "STRING"));
        activityProps.put("learningObjectives", Map.of("type", "STRING"));

        Map<String, Object> deliveryTypeSchema = new LinkedHashMap<>();
        deliveryTypeSchema.put("type", "STRING");
        if (!deliveryCodes.isEmpty()) {
            deliveryTypeSchema.put("enum", deliveryCodes);
        }
        activityProps.put("deliveryTypeCode", deliveryTypeSchema);

        Map<String, Object> trainingFormatSchema = new LinkedHashMap<>();
        trainingFormatSchema.put("type", "STRING");
        if (!formatCodes.isEmpty()) {
            trainingFormatSchema.put("enum", formatCodes);
        }
        activityProps.put("trainingFormatCode", trainingFormatSchema);

        activityProps.put("durationMinutes", Map.of("type", "INTEGER"));
        activityProps.put("materialsNote", Map.of("type", "STRING"));

        Map<String, Object> activitySchema = new LinkedHashMap<>();
        activitySchema.put("type", "OBJECT");
        activitySchema.put("required", List.of("content", "learningObjectives", "deliveryTypeCode", "trainingFormatCode", "durationMinutes", "materialsNote"));
        activitySchema.put("properties", activityProps);

        Map<String, Object> sessionProps = new LinkedHashMap<>();
        sessionProps.put("content", Map.of("type", "STRING"));
        sessionProps.put("note", Map.of("type", "STRING"));
        sessionProps.put("activities", Map.of("type", "ARRAY", "items", activitySchema));

        Map<String, Object> sessionSchema = new LinkedHashMap<>();
        sessionSchema.put("type", "OBJECT");
        sessionSchema.put("required", List.of("content", "note", "activities"));
        sessionSchema.put("properties", sessionProps);

        Map<String, Object> chapterProps = new LinkedHashMap<>();
        chapterProps.put("name", Map.of("type", "STRING"));
        chapterProps.put("sessions", Map.of("type", "ARRAY", "items", sessionSchema));

        Map<String, Object> chapterSchema = new LinkedHashMap<>();
        chapterSchema.put("type", "OBJECT");
        chapterSchema.put("required", List.of("name", "sessions"));
        chapterSchema.put("properties", chapterProps);

        Map<String, Object> rootProps = new LinkedHashMap<>();
        rootProps.put("chapters", Map.of("type", "ARRAY", "items", chapterSchema));

        Map<String, Object> rootSchema = new LinkedHashMap<>();
        rootSchema.put("type", "OBJECT");
        rootSchema.put("required", List.of("chapters"));
        rootSchema.put("properties", rootProps);

        return rootSchema;
    }
}

