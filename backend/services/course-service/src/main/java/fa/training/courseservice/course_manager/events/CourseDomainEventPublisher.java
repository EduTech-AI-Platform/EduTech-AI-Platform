package fa.training.courseservice.course_manager.events;

import fa.training.courseservice.config.RabbitMqConfig;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Map;

@Slf4j
@Component
@RequiredArgsConstructor
public class CourseDomainEventPublisher {

    private final ObjectProvider<RabbitTemplate> rabbitTemplateProvider;

    public void publishClassStatusChanged(Long classId, String classCode, String previousStatus, String newStatus) {
        publish("course.class.status-changed", Map.of(
                "eventType", "ClassStatusChanged",
                "classId", classId,
                "classCode", classCode != null ? classCode : "",
                "previousStatus", previousStatus != null ? previousStatus : "",
                "newStatus", newStatus != null ? newStatus : "",
                "occurredAt", Instant.now().toString()
        ));
    }

    public void publishEnrollmentChanged(Long enrollmentId, Long classId, Long traineeId, String status) {
        publish("course.enrollment.changed", Map.of(
                "eventType", "EnrollmentChanged",
                "enrollmentId", enrollmentId != null ? enrollmentId : 0L,
                "classId", classId != null ? classId : 0L,
                "traineeId", traineeId != null ? traineeId : 0L,
                "status", status != null ? status : "",
                "occurredAt", Instant.now().toString()
        ));
    }

    public void publishAttendanceRecorded(Long classId, int updatedCount) {
        publish("course.attendance.recorded", Map.of(
                "eventType", "AttendanceRecorded",
                "classId", classId != null ? classId : 0L,
                "updatedCount", updatedCount,
                "occurredAt", Instant.now().toString()
        ));
    }

    public void publishMarksLocked(Long classId, Long topicId, String action) {
        publish("course.marks.locked", Map.of(
                "eventType", "MarksLocked",
                "classId", classId != null ? classId : 0L,
                "topicId", topicId != null ? topicId : 0L,
                "action", action != null ? action : "",
                "occurredAt", Instant.now().toString()
        ));
    }

    private void publish(String routingKey, Map<String, Object> payload) {
        RabbitTemplate template = rabbitTemplateProvider.getIfAvailable();
        if (template == null) {
            return;
        }
        try {
            template.convertAndSend(RabbitMqConfig.COURSE_EVENTS_EXCHANGE, routingKey, payload);
        } catch (Exception ex) {
            log.warn("Failed to publish domain event {} (non-fatal): {}", routingKey, ex.getMessage());
        }
    }
}
