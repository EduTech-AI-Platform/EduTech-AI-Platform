package fa.training.courseservice.course_manager.services.outline_ai;

import fa.training.courseservice.course_manager.config.AiOutlineProperties;
import fa.training.courseservice.course_manager.dtos.requests.TopicOutlineApplyRequest;
import fa.training.courseservice.course_manager.dtos.requests.TopicOutlinePreviewRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicChapterTreeResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicOutlineApplyResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicOutlineChapterPreviewDTO;
import fa.training.courseservice.course_manager.dtos.responses.TopicOutlinePreviewResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicOutlineSessionPreviewDTO;
import fa.training.courseservice.course_manager.dtos.responses.TopicOutlineActivityPreviewDTO;
import fa.training.courseservice.course_manager.entites.*;
import fa.training.courseservice.course_manager.enums.TopicStatus;
import fa.training.courseservice.course_manager.repositories.*;
import fa.training.courseservice.course_manager.services.topic_chapter.TopicChapterService;
import fa.training.courseservice.course_manager.services.topic_session.TopicSessionService;
import fa.training.courseservice.exception.ConflictException;
import fa.training.courseservice.exception.ResourceNotFoundException;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TopicOutlineAiServiceImpl implements TopicOutlineAiService {

    TopicRepository topicRepository;
    TopicChapterRepository topicChapterRepository;
    TopicSessionRepository topicSessionRepository;
    TopicActivityRepository topicActivityRepository;
    TopicAssessmentRepository topicAssessmentRepository;
    DeliveryTypeRepository deliveryTypeRepository;
    TrainingFormatRepository trainingFormatRepository;
    TopicChapterService topicChapterService;
    TopicSessionService topicSessionService;
    AiOutlineGenerator aiOutlineGenerator;
    OutlineNormalizer outlineNormalizer;
    AiOutlineProperties aiProperties;

    @Override
    @Transactional(readOnly = true)
    public TopicOutlinePreviewResponse previewOutline(Long topicId, TopicOutlinePreviewRequest request) {
        Topic topic = topicRepository.findById(topicId).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Topic not found with id: " + topicId));

        List<TopicChapterTreeResponse> existingTree = topicChapterService.getTreeByTopicId(topicId);
        String existingOutlineSummary = formatExistingOutline(existingTree);

        List<DeliveryType> activeDeliveryTypes = deliveryTypeRepository.findAll().stream()
                .filter(dt -> Boolean.TRUE.equals(dt.getIsActive()))
                .toList();

        List<TrainingFormat> activeTrainingFormats = trainingFormatRepository.findAll().stream()
                .filter(tf -> Boolean.TRUE.equals(tf.getIsActive()))
                .toList();

        List<TopicAssessment> assessments = topicAssessmentRepository.findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(topicId);

        String topicDesc = buildTopicDescriptionContext(topic);

        AiOutlineProperties.Outline outlineCfg = aiProperties.getOutline();

        AiPromptContext promptContext = AiPromptContext.builder()
                .topicId(topic.getId())
                .topicCode(topic.getCode())
                .topicName(topic.getName())
                .technicalGroup(topic.getTechnicalGroup() != null ? topic.getTechnicalGroup().getName() : null)
                .topicDescription(topicDesc)
                .targetTotalMinutes(request != null ? request.getTargetTotalMinutes() : null)
                .specialRequest(request != null ? request.getSpecialRequest() : null)
                .existingOutlineSummary(existingOutlineSummary)
                .assessments(assessments)
                .allowedDeliveryTypes(activeDeliveryTypes)
                .allowedTrainingFormats(activeTrainingFormats)
                .minChapters(1)
                .maxChapters(outlineCfg.getMaxChapters())
                .maxSessions(outlineCfg.getMaxSessionsPerChapter())
                .maxActivities(outlineCfg.getMaxActivitiesPerSession())
                .minMinutes(outlineCfg.getMinActivityMinutes())
                .maxMinutes(outlineCfg.getMaxActivityMinutes())
                .build();

        List<TopicOutlineChapterPreviewDTO> generatedChapters = aiOutlineGenerator.generateOutline(promptContext);

        Set<String> activeDeliveryCodes = activeDeliveryTypes.stream()
                .map(DeliveryType::getCode)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Set<String> activeFormatCodes = activeTrainingFormats.stream()
                .map(TrainingFormat::getCode)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        OutlineNormalizationResult result = outlineNormalizer.normalizeForPreview(
                generatedChapters,
                outlineCfg,
                activeDeliveryCodes,
                activeFormatCodes
        );

        return TopicOutlinePreviewResponse.builder()
                .topicId(topic.getId())
                .topicCode(topic.getCode())
                .topicName(topic.getName())
                .totalDurationMinutes(result.getTotalDurationMinutes())
                .chapterCount(result.getChapterCount())
                .sessionCount(result.getSessionCount())
                .activityCount(result.getActivityCount())
                .chapters(result.getChapters())
                .warnings(result.getWarnings())
                .build();
    }

    @Override
    @Transactional
    public TopicOutlineApplyResponse applyOutline(Long topicId, TopicOutlineApplyRequest request) {
        Topic topic = topicRepository.findById(topicId).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Topic not found with id: " + topicId));

        if (topic.getStatus() != TopicStatus.DRAFT) {
            throw new ConflictException("Only DRAFT topic can be modified");
        }

        checkModifyPermission();

        Map<String, DeliveryType> deliveryTypeMap = deliveryTypeRepository.findAll().stream()
                .filter(dt -> Boolean.TRUE.equals(dt.getIsActive()) && dt.getCode() != null)
                .collect(Collectors.toMap(dt -> dt.getCode().toUpperCase(Locale.ROOT), dt -> dt, (a, b) -> a));

        Map<String, TrainingFormat> formatMap = trainingFormatRepository.findAll().stream()
                .filter(tf -> Boolean.TRUE.equals(tf.getIsActive()) && tf.getCode() != null)
                .collect(Collectors.toMap(tf -> tf.getCode().toUpperCase(Locale.ROOT), tf -> tf, (a, b) -> a));

        Set<String> activeDeliveryCodes = deliveryTypeRepository.findAll().stream()
                .filter(dt -> Boolean.TRUE.equals(dt.getIsActive()) && dt.getCode() != null)
                .map(DeliveryType::getCode)
                .collect(Collectors.toSet());

        Set<String> activeFormatCodes = trainingFormatRepository.findAll().stream()
                .filter(tf -> Boolean.TRUE.equals(tf.getIsActive()) && tf.getCode() != null)
                .map(TrainingFormat::getCode)
                .collect(Collectors.toSet());

        OutlineNormalizationResult normalized = outlineNormalizer.validateAndNormalizeForApply(
                request != null ? request.getChapters() : null,
                aiProperties.getOutline(),
                activeDeliveryCodes,
                activeFormatCodes
        );

        List<TopicChapter> existingChapters = topicChapterRepository.findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(topicId);
        int maxChapterOrder = existingChapters.stream()
                .map(TopicChapter::getOrderNo)
                .filter(Objects::nonNull)
                .max(Integer::compareTo)
                .orElse(0);

        Set<String> existingChapterNames = existingChapters.stream()
                .map(TopicChapter::getName)
                .filter(Objects::nonNull)
                .map(String::trim)
                .collect(Collectors.toCollection(HashSet::new));

        List<TopicSession> existingSessions = topicSessionRepository.findByChapter_Topic_IdOrderBySessionNoAsc(topicId);
        int maxSessionNo = existingSessions.stream()
                .map(TopicSession::getSessionNo)
                .filter(Objects::nonNull)
                .max(Integer::compareTo)
                .orElse(0);

        int createdChapters = 0;
        int createdSessions = 0;
        int createdActivities = 0;

        for (TopicOutlineChapterPreviewDTO chDto : normalized.getChapters()) {
            String chapterName = chDto.getName().trim();
            // Disambiguate against existing chapter names in this topic
            String finalChapterName = chapterName;
            int disambiguationIndex = 2;
            while (existingChapterNames.contains(finalChapterName)) {
                String suffix = " (" + disambiguationIndex + ")";
                if (chapterName.length() + suffix.length() > 255) {
                    finalChapterName = chapterName.substring(0, 255 - suffix.length()) + suffix;
                } else {
                    finalChapterName = chapterName + suffix;
                }
                disambiguationIndex++;
            }
            existingChapterNames.add(finalChapterName);

            TopicChapter chapter = TopicChapter.builder()
                    .topic(topic)
                    .orderNo(++maxChapterOrder)
                    .name(finalChapterName)
                    .isActive(true)
                    .build();

            TopicChapter savedChapter = topicChapterRepository.save(chapter);
            createdChapters++;

            int sessionOrder = 1;
            for (TopicOutlineSessionPreviewDTO sessDto : chDto.getSessions()) {
                TopicSession session = TopicSession.builder()
                    .chapter(savedChapter)
                    .sessionNo(++maxSessionNo)
                    .orderNo(sessionOrder++)
                    .content(sessDto.getContent())
                    .note(sessDto.getNote())
                    .isActive(true)
                    .build();

                TopicSession savedSession = topicSessionRepository.save(session);
                createdSessions++;

                int activityOrder = 1;
                for (TopicOutlineActivityPreviewDTO actDto : sessDto.getActivities()) {
                    DeliveryType deliveryType = actDto.getDeliveryTypeCode() != null
                            ? deliveryTypeMap.get(actDto.getDeliveryTypeCode().toUpperCase(Locale.ROOT))
                            : null;
                    TrainingFormat trainingFormat = actDto.getTrainingFormatCode() != null
                            ? formatMap.get(actDto.getTrainingFormatCode().toUpperCase(Locale.ROOT))
                            : null;

                    TopicActivity activity = TopicActivity.builder()
                            .session(savedSession)
                            .orderNo(activityOrder++)
                            .content(actDto.getContent())
                            .learningObjectives(actDto.getLearningObjectives())
                            .deliveryType(deliveryType)
                            .trainingFormat(trainingFormat)
                            .durationMinutes(actDto.getDurationMinutes())
                            .materialsNote(actDto.getMaterialsNote())
                            .isActive(true)
                            .build();

                    topicActivityRepository.save(activity);
                    createdActivities++;
                }
            }
        }

        // Resequence to ensure 100% data integrity with all session number invariants
        topicSessionService.resequenceTopicSessionNumbers(topicId);

        List<TopicChapterTreeResponse> fullTree = topicChapterService.getTreeByTopicId(topicId);

        return TopicOutlineApplyResponse.builder()
                .topicId(topic.getId())
                .createdChapterCount(createdChapters)
                .createdSessionCount(createdSessions)
                .createdActivityCount(createdActivities)
                .chapters(fullTree)
                .build();
    }

    private void checkModifyPermission() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated()) {
            return;
        }

        boolean allowed = auth.getAuthorities().stream().anyMatch(a -> {
            String role = a.getAuthority();
            return "ROLE_ADMIN".equalsIgnoreCase(role)
                    || "ADMIN".equalsIgnoreCase(role)
                    || "TOPIC_CREATE".equalsIgnoreCase(role)
                    || "TOPIC_UPDATE".equalsIgnoreCase(role)
                    || "TOPIC_CHAPTER_CREATE".equalsIgnoreCase(role);
        });

        if (!allowed) {
            throw new AccessDeniedException("You don't have permission to modify topic outline");
        }
    }

    private String buildTopicDescriptionContext(Topic topic) {
        StringBuilder sb = new StringBuilder();
        appendIfPresent(sb, "Course Objectives", topic.getCourseObjectives());
        appendIfPresent(sb, "Training Audience", topic.getTrainingAudience());
        appendIfPresent(sb, "Topic Outline", topic.getTopicOutline());
        appendIfPresent(sb, "Reference Materials", topic.getReferenceMaterials());
        appendIfPresent(sb, "Textbook", topic.getTextbook());

        String text = sb.toString().trim();
        if (text.isEmpty()) {
            return "none";
        }
        if (text.length() > 2000) {
            return text.substring(0, 2000);
        }
        return text;
    }

    private void appendIfPresent(StringBuilder sb, String label, String value) {
        if (value != null && !value.isBlank()) {
            if (!sb.isEmpty()) {
                sb.append("\n");
            }
            sb.append(label).append(": ").append(value.trim());
        }
    }

    private String formatExistingOutline(List<TopicChapterTreeResponse> tree) {
        if (tree == null || tree.isEmpty()) {
            return "none";
        }
        StringBuilder sb = new StringBuilder();
        for (TopicChapterTreeResponse ch : tree) {
            sb.append("Chapter ").append(ch.getOrderNo()).append(": ").append(ch.getName());
            if (ch.getSessions() != null && !ch.getSessions().isEmpty()) {
                sb.append(" (Sessions: ");
                String sessionNames = ch.getSessions().stream()
                        .map(s -> "Session " + s.getSessionNo() + ": " + (s.getContent() != null ? s.getContent() : "Untitled"))
                        .collect(Collectors.joining("; "));
                sb.append(sessionNames).append(")");
            }
            sb.append("\n");
        }
        return sb.toString().trim();
    }
}

