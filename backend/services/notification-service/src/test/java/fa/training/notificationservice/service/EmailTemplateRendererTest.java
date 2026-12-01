package fa.training.notificationservice.service;

import fa.training.notificationservice.dto.Email;
import fa.training.notificationservice.exception.EmailTemplateException;
import fa.training.notificationservice.service.impl.EmailTemplateRendererImpl;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class EmailTemplateRendererTest {

    private final EmailTemplateRenderer renderer = new EmailTemplateRendererImpl();

    private final Map<String, String> variables = Map.of(
            "candidateName", "Nguyễn Văn An",
            "examName", "Java Core Final",
            "startTime", "09:00 01/11/2026",
            "link", "https://exam.example.test/invite?token=abc&lang=vi");

    @Test
    void rendersReviewApprovalLinkAndEscapesAssessmentText() {
        Email email = renderer.render("review-check-requested",1,"teacher@example.test",Map.of(
                "assessmentTitle","<script>Java</script>","reviewUrl","https://lms.example.test/peer-reviews/instructor/assignment"));
        assertThat(email.subject()).contains("Review requires your approval");
        assertThat(email.body()).contains("&lt;script&gt;").contains("/peer-reviews/instructor/assignment")
                .doesNotContain("<script>").contains("cannot be used or released");
    }

    @Test
    void rendersSubjectAndBodyWithVariables() {
        Email email = renderer.render("exam-invitation", 1, "student@example.com", variables);

        assertThat(email.to()).isEqualTo("student@example.com");
        assertThat(email.subject()).isEqualTo("Mời dự thi: Java Core Final");
        assertThat(email.body()).contains("Nguyễn Văn An").contains("09:00 01/11/2026");
    }

    @Test
    void escapesHtmlInVariableValues() {
        Map<String, String> hostile = Map.of(
                "candidateName", "<script>alert(1)</script>",
                "examName", "Java",
                "startTime", "now",
                "link", "https://exam.example.test/?a=1&b=2");

        Email email = renderer.render("exam-invitation", 1, "student@example.com", hostile);

        assertThat(email.body()).doesNotContain("<script>");
        assertThat(email.body()).contains("&lt;script&gt;");
        assertThat(email.body()).contains("a=1&amp;b=2");
    }

    @Test
    void keepsSubjectOnOneLineEvenWhenValueHasNewlines() {
        Map<String, String> multiline = Map.of(
                "candidateName", "An",
                "examName", "Java\r\nBcc: x@y.com",
                "startTime", "now",
                "link", "https://exam.example.test");

        Email email = renderer.render("exam-invitation", 1, "student@example.com", multiline);

        assertThat(email.subject()).doesNotContain("\n").doesNotContain("\r");
    }

    @Test
    void rejectsMissingVariable() {
        assertThatThrownBy(() -> renderer.render("exam-invitation", 1, "student@example.com", Map.of("examName", "x")))
                .isInstanceOf(EmailTemplateException.class)
                .hasMessageContaining("Missing template variable");
    }

    @Test
    void rejectsUnknownTemplateOrVersion() {
        assertThatThrownBy(() -> renderer.render("no-such-template", 1, "student@example.com", variables))
                .isInstanceOf(EmailTemplateException.class);
        assertThatThrownBy(() -> renderer.render("exam-invitation", 99, "student@example.com", variables))
                .isInstanceOf(EmailTemplateException.class);
    }

    @Test
    void rejectsTemplateKeysThatTryToEscapeTheTemplateFolder() {
        assertThatThrownBy(() -> renderer.render("../application", 1, "student@example.com", variables))
                .isInstanceOf(EmailTemplateException.class);
        assertThatThrownBy(() -> renderer.render("Exam-Invitation", 1, "student@example.com", variables))
                .isInstanceOf(EmailTemplateException.class);
    }
}
