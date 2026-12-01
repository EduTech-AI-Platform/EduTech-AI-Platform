package fa.training.assessmentservice.messaging;

import fa.training.assessmentservice.config.InvitationMailProperties;
import fa.training.assessmentservice.domain.CandidateGroup;
import fa.training.assessmentservice.domain.CandidateGroupMember;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class InvitationMailComposer {
    private static final DateTimeFormatter WHEN =
            DateTimeFormatter.ofPattern("EEE dd MMM yyyy, HH:mm '(GMT'xxx', 'VV')'", Locale.ENGLISH);

    private final InvitationMailProperties properties;

    public EmailRequestedMessage compose(CandidateGroupMember member, CandidateGroup group, String link, ZoneId zone) {
        return new EmailRequestedMessage(
                UUID.randomUUID(),
                member.getEmail(),
                properties.templateKey(),
                properties.templateVersion(),
                "candidate-group-member:" + member.getId(),
                Map.of("candidateName", member.getFullName(),
                        "examName", group.getAssessment().getTitle(),
                        "startTime", when(group.getStartsAt(), zone),
                        "endTime", when(group.getEndsAt(), zone),
                        "link", link));
    }

    static String when(Instant instant, ZoneId zone) {
        return WHEN.format(instant.atZone(zone));
    }
}
