package fa.training.courseservice.course_manager.services.outline_ai;

import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.course_manager.config.AiOutlineProperties;
import fa.training.courseservice.course_manager.dtos.responses.TopicOutlineActivityPreviewDTO;
import fa.training.courseservice.course_manager.dtos.responses.TopicOutlineChapterPreviewDTO;
import fa.training.courseservice.course_manager.dtos.responses.TopicOutlineSessionPreviewDTO;
import fa.training.courseservice.exception.OutlineValidationException;
import org.springframework.stereotype.Component;

import java.util.*;

@Component
public class OutlineNormalizer {

    public OutlineNormalizationResult normalizeForPreview(
            List<TopicOutlineChapterPreviewDTO> inputChapters,
            AiOutlineProperties.Outline config,
            Set<String> activeDeliveryCodes,
            Set<String> activeFormatCodes
    ) {
        return normalizeInternal(inputChapters, config, activeDeliveryCodes, activeFormatCodes, false);
    }

    public OutlineNormalizationResult validateAndNormalizeForApply(
            List<TopicOutlineChapterPreviewDTO> inputChapters,
            AiOutlineProperties.Outline config,
            Set<String> activeDeliveryCodes,
            Set<String> activeFormatCodes
    ) {
        return normalizeInternal(inputChapters, config, activeDeliveryCodes, activeFormatCodes, true);
    }

    private OutlineNormalizationResult normalizeInternal(
            List<TopicOutlineChapterPreviewDTO> inputChapters,
            AiOutlineProperties.Outline config,
            Set<String> activeDeliveryCodes,
            Set<String> activeFormatCodes,
            boolean isStrict
    ) {
        ValidationContext ctx = new ValidationContext();
        List<String> warnings = new ArrayList<>();
        List<TopicOutlineChapterPreviewDTO> normalizedChapters = new ArrayList<>();

        if (inputChapters == null || inputChapters.isEmpty()) {
            if (isStrict) {
                ctx.add("chapters", "Outline must contain at least one chapter");
                throw new OutlineValidationException("Outline must contain at least one chapter", ctx.getErrors());
            } else {
                throw new OutlineValidationException("AI không tạo được outline hợp lệ",
                        Map.of("chapters", List.of("AI không tạo được outline hợp lệ")));
            }
        }

        List<TopicOutlineChapterPreviewDTO> chapters = new ArrayList<>(inputChapters);
        int maxChapters = config.getMaxChapters();
        int maxSessionsPerChapter = config.getMaxSessionsPerChapter();
        int maxActivitiesPerSession = config.getMaxActivitiesPerSession();
        int minActivityMinutes = config.getMinActivityMinutes();
        int maxActivityMinutes = config.getMaxActivityMinutes();

        if (chapters.size() > maxChapters) {
            if (isStrict) {
                ctx.add("chapters", "Number of chapters exceeds maximum allowed (" + maxChapters + ")");
            } else {
                chapters = new ArrayList<>(chapters.subList(0, maxChapters));
                warnings.add("Exceeded maximum chapters limit (" + maxChapters + "). Truncated extra chapters.");
            }
        }

        Map<String, String> deliveryCaseMap = new HashMap<>();
        if (activeDeliveryCodes != null) {
            for (String code : activeDeliveryCodes) {
                if (code != null) {
                    deliveryCaseMap.put(code.toUpperCase(Locale.ROOT), code);
                }
            }
        }

        Map<String, String> formatCaseMap = new HashMap<>();
        if (activeFormatCodes != null) {
            for (String code : activeFormatCodes) {
                if (code != null) {
                    formatCaseMap.put(code.toUpperCase(Locale.ROOT), code);
                }
            }
        }

        Map<String, Integer> nameCounts = new HashMap<>();

        for (int i = 0; i < chapters.size(); i++) {
            TopicOutlineChapterPreviewDTO chapter = chapters.get(i);
            String rawName = chapter != null ? chapter.getName() : null;
            String chapterName;

            if (rawName == null || rawName.trim().isEmpty()) {
                if (isStrict) {
                    ctx.add("chapters[" + i + "].name", "Chapter name cannot be empty");
                    chapterName = "Chapter " + (i + 1);
                } else {
                    chapterName = "Chapter " + (i + 1);
                    warnings.add("Chapter " + (i + 1) + " had an empty name and was assigned a default name.");
                }
            } else {
                chapterName = rawName.trim();
                if (chapterName.length() > 255) {
                    if (isStrict) {
                        ctx.add("chapters[" + i + "].name", "Chapter name exceeds 255 characters");
                    } else {
                        chapterName = chapterName.substring(0, 255);
                        warnings.add("Chapter name '" + rawName.trim() + "' was truncated to 255 characters.");
                    }
                }
            }

            // Deduplicate chapter names within the payload
            String baseKey = chapterName.toLowerCase(Locale.ROOT);
            int count = nameCounts.getOrDefault(baseKey, 0) + 1;
            nameCounts.put(baseKey, count);
            if (count > 1) {
                String suffix = " (" + count + ")";
                if (chapterName.length() + suffix.length() > 255) {
                    chapterName = chapterName.substring(0, 255 - suffix.length()) + suffix;
                } else {
                    chapterName = chapterName + suffix;
                }
            }

            List<TopicOutlineSessionPreviewDTO> rawSessions = chapter != null ? chapter.getSessions() : null;
            if (rawSessions == null || rawSessions.isEmpty()) {
                if (isStrict) {
                    ctx.add("chapters[" + i + "].sessions", "Chapter '" + chapterName + "' must contain at least one session");
                } else {
                    warnings.add("Chapter '" + chapterName + "' has no sessions and was removed.");
                }
                continue;
            }

            List<TopicOutlineSessionPreviewDTO> sessionsToProcess = new ArrayList<>(rawSessions);
            if (sessionsToProcess.size() > maxSessionsPerChapter) {
                if (isStrict) {
                    ctx.add("chapters[" + i + "].sessions", "Session count in chapter '" + chapterName + "' exceeds maximum allowed (" + maxSessionsPerChapter + ")");
                } else {
                    sessionsToProcess = new ArrayList<>(sessionsToProcess.subList(0, maxSessionsPerChapter));
                    warnings.add("Chapter '" + chapterName + "' exceeded maximum session limit (" + maxSessionsPerChapter + "). Extra sessions were truncated.");
                }
            }

            List<TopicOutlineSessionPreviewDTO> normalizedSessions = new ArrayList<>();

            for (int s = 0; s < sessionsToProcess.size(); s++) {
                TopicOutlineSessionPreviewDTO session = sessionsToProcess.get(s);
                String rawContent = session != null ? session.getContent() : null;
                String sessionContent;

                if (rawContent == null || rawContent.trim().isEmpty()) {
                    if (isStrict) {
                        ctx.add("chapters[" + i + "].sessions[" + s + "].content", "Session content cannot be empty");
                        sessionContent = "Session " + (s + 1);
                    } else {
                        sessionContent = "Session " + (s + 1);
                        warnings.add("A session in chapter '" + chapterName + "' had empty content and was assigned a default title.");
                    }
                } else {
                    sessionContent = rawContent.trim();
                    if (sessionContent.length() > 255) {
                        if (isStrict) {
                            ctx.add("chapters[" + i + "].sessions[" + s + "].content", "Session content exceeds 255 characters");
                        } else {
                            sessionContent = sessionContent.substring(0, 255);
                            warnings.add("Session content in chapter '" + chapterName + "' was truncated to 255 characters.");
                        }
                    }
                }

                String rawNote = session != null ? session.getNote() : null;
                String sessionNote = rawNote != null ? rawNote.trim() : "";
                if (sessionNote.length() > 1000) {
                    if (isStrict) {
                        ctx.add("chapters[" + i + "].sessions[" + s + "].note", "Session note exceeds 1000 characters");
                    } else {
                        sessionNote = sessionNote.substring(0, 1000);
                        warnings.add("Session note in '" + sessionContent + "' was truncated to 1000 characters.");
                    }
                }

                List<TopicOutlineActivityPreviewDTO> rawActivities = session != null ? session.getActivities() : null;
                if (rawActivities == null || rawActivities.isEmpty()) {
                    if (isStrict) {
                        ctx.add("chapters[" + i + "].sessions[" + s + "].activities", "Session '" + sessionContent + "' must contain at least one activity");
                    } else {
                        warnings.add("Session '" + sessionContent + "' in chapter '" + chapterName + "' has no activities and was removed.");
                    }
                    continue;
                }

                List<TopicOutlineActivityPreviewDTO> activitiesToProcess = new ArrayList<>(rawActivities);
                if (activitiesToProcess.size() > maxActivitiesPerSession) {
                    if (isStrict) {
                        ctx.add("chapters[" + i + "].sessions[" + s + "].activities", "Activity count in session '" + sessionContent + "' exceeds maximum allowed (" + maxActivitiesPerSession + ")");
                    } else {
                        activitiesToProcess = new ArrayList<>(activitiesToProcess.subList(0, maxActivitiesPerSession));
                        warnings.add("Session '" + sessionContent + "' exceeded maximum activity limit (" + maxActivitiesPerSession + "). Extra activities were truncated.");
                    }
                }

                List<TopicOutlineActivityPreviewDTO> normalizedActivities = new ArrayList<>();

                for (int a = 0; a < activitiesToProcess.size(); a++) {
                    TopicOutlineActivityPreviewDTO act = activitiesToProcess.get(a);
                    String rawActContent = act != null ? act.getContent() : null;
                    String actContent;

                    if (rawActContent == null || rawActContent.trim().isEmpty()) {
                        if (isStrict) {
                            ctx.add("chapters[" + i + "].sessions[" + s + "].activities[" + a + "].content", "Activity content cannot be empty");
                            actContent = "Activity " + (a + 1);
                        } else {
                            actContent = "Activity " + (a + 1);
                            warnings.add("An activity in session '" + sessionContent + "' had empty content and was assigned a default title.");
                        }
                    } else {
                        actContent = rawActContent.trim();
                    }

                    Integer duration = act != null ? act.getDurationMinutes() : null;
                    if (duration == null || duration < minActivityMinutes || duration > maxActivityMinutes) {
                        if (isStrict) {
                            ctx.add("chapters[" + i + "].sessions[" + s + "].activities[" + a + "].durationMinutes",
                                    "Activity duration must be between " + minActivityMinutes + " and " + maxActivityMinutes + " minutes");
                        } else {
                            if (duration == null || duration < minActivityMinutes) {
                                duration = minActivityMinutes;
                                warnings.add("Activity '" + actContent + "' duration was below minimum and clamped to " + minActivityMinutes + " minutes.");
                            } else {
                                duration = maxActivityMinutes;
                                warnings.add("Activity '" + actContent + "' duration exceeded maximum and clamped to " + maxActivityMinutes + " minutes.");
                            }
                        }
                    }

                    String rawDeliveryCode = act != null && act.getDeliveryTypeCode() != null ? act.getDeliveryTypeCode().trim() : "";
                    String canonicalDeliveryCode = deliveryCaseMap.get(rawDeliveryCode.toUpperCase(Locale.ROOT));
                    if (canonicalDeliveryCode == null) {
                        if (isStrict) {
                            ctx.add("chapters[" + i + "].sessions[" + s + "].activities[" + a + "].deliveryTypeCode",
                                    "Invalid or inactive delivery type code: " + rawDeliveryCode);
                        } else {
                            warnings.add("Activity '" + actContent + "' had invalid or inactive delivery type code ('" + rawDeliveryCode + "') and was removed.");
                            continue;
                        }
                    }
                    String deliveryCode = canonicalDeliveryCode;

                    String rawFormatCode = act != null && act.getTrainingFormatCode() != null ? act.getTrainingFormatCode().trim() : "";
                    String canonicalFormatCode = formatCaseMap.get(rawFormatCode.toUpperCase(Locale.ROOT));
                    if (canonicalFormatCode == null) {
                        if (isStrict) {
                            ctx.add("chapters[" + i + "].sessions[" + s + "].activities[" + a + "].trainingFormatCode",
                                    "Invalid or inactive training format code: " + rawFormatCode);
                        } else {
                            warnings.add("Activity '" + actContent + "' had invalid or inactive training format code ('" + rawFormatCode + "') and was removed.");
                            continue;
                        }
                    }
                    String formatCode = canonicalFormatCode;

                    normalizedActivities.add(TopicOutlineActivityPreviewDTO.builder()
                            .content(actContent)
                            .learningObjectives(act != null && act.getLearningObjectives() != null ? act.getLearningObjectives().trim() : "")
                            .deliveryTypeCode(deliveryCode)
                            .trainingFormatCode(formatCode)
                            .durationMinutes(duration)
                            .materialsNote(act != null && act.getMaterialsNote() != null ? act.getMaterialsNote().trim() : "")
                            .build());
                }

                if (!isStrict && normalizedActivities.isEmpty()) {
                    warnings.add("Session '" + sessionContent + "' in chapter '" + chapterName + "' has no valid activities remaining and was removed.");
                    continue;
                }

                normalizedSessions.add(TopicOutlineSessionPreviewDTO.builder()
                        .content(sessionContent)
                        .note(sessionNote)
                        .activities(normalizedActivities)
                        .build());
            }

            if (!isStrict && normalizedSessions.isEmpty()) {
                warnings.add("Chapter '" + chapterName + "' has no valid sessions remaining and was removed.");
                continue;
            }

            normalizedChapters.add(TopicOutlineChapterPreviewDTO.builder()
                    .name(chapterName)
                    .sessions(normalizedSessions)
                    .build());
        }

        if (isStrict && ctx.hasErrors()) {
            throw new OutlineValidationException("Strict outline validation failed", ctx.getErrors());
        }

        if (normalizedChapters.isEmpty()) {
            throw new OutlineValidationException("AI không tạo được outline hợp lệ",
                    Map.of("outline", List.of("AI không tạo được outline hợp lệ")));
        }

        int totalDuration = 0;
        int totalSessions = 0;
        int totalActivities = 0;

        for (TopicOutlineChapterPreviewDTO ch : normalizedChapters) {
            for (TopicOutlineSessionPreviewDTO sess : ch.getSessions()) {
                totalSessions++;
                for (TopicOutlineActivityPreviewDTO act : sess.getActivities()) {
                    totalActivities++;
                    if (act.getDurationMinutes() != null) {
                        totalDuration += act.getDurationMinutes();
                    }
                }
            }
        }

        return OutlineNormalizationResult.builder()
                .chapters(normalizedChapters)
                .warnings(warnings)
                .totalDurationMinutes(totalDuration)
                .chapterCount(normalizedChapters.size())
                .sessionCount(totalSessions)
                .activityCount(totalActivities)
                .build();
    }
}

