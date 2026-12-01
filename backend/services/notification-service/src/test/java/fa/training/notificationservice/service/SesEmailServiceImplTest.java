package fa.training.notificationservice.service;

import com.icegreen.greenmail.junit5.GreenMailExtension;
import com.icegreen.greenmail.util.ServerSetupTest;
import fa.training.notificationservice.dto.Email;
import fa.training.notificationservice.service.impl.SesEmailServiceImpl;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.RegisterExtension;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.mail.autoconfigure.MailSenderAutoConfiguration;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.mail.MailSendException;

import java.net.ConnectException;

import static org.assertj.core.api.AssertionsForClassTypes.assertThat;
import static org.assertj.core.api.AssertionsForClassTypes.assertThatThrownBy;

class SesEmailServiceImplTest {

    @RegisterExtension
    static GreenMailExtension greenMail = new GreenMailExtension(ServerSetupTest.SMTP);

    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withConfiguration(AutoConfigurations.of(MailSenderAutoConfiguration.class))
            .withUserConfiguration(SesEmailServiceImpl.class)
            .withPropertyValues(
                    "spring.mail.host=localhost",
                    "spring.mail.port=" + ServerSetupTest.SMTP.getPort(),
                    "spring.mail.properties.mail.smtp.connectiontimeout=2000",
                    "spring.mail.properties.mail.smtp.timeout=2000",
                    "spring.mail.properties.mail.smtp.writetimeout=2000",
                    "app.mail.from=no-reply@exam.test");

    @Test
    void sendsUtf8HtmlMail() {
        runner.run(context -> {
            String subject = "Mời dự thi Java Core";
            String body = "<p>Xin chào, <a href=\"https://exam.test/invite\">vào làm bài</a></p>";

            context.getBean(EmailService.class).send(new Email("student@example.com", subject, body));

            MimeMessage[] received = greenMail.getReceivedMessages();
            assertThat(received).hasSize(1);
            assertThat(received[0].getSubject()).isEqualTo(subject);
            assertThat(received[0].getFrom()[0].toString()).isEqualTo("no-reply@exam.test");
            assertThat(received[0].getAllRecipients()[0].toString()).isEqualTo("student@example.com");
            assertThat(received[0].getContentType()).startsWith("text/html");
            assertThat((String) received[0].getContent()).contains("vào làm bài");
        });
    }

    @Test
    void failsFastAndKeepsCauseWhenSmtpIsDown() {
        runner.withPropertyValues("spring.mail.port=1").run(context -> {
            EmailService service = context.getBean(EmailService.class);
            Email email = new Email("student@example.com", "Mời dự thi", "<p>Xin chào</p>");

            assertThatThrownBy(() -> service.send(email))
                    .isInstanceOf(MailSendException.class)
                    .hasRootCauseInstanceOf(ConnectException.class);
        });
    }

    @Test
    void rejectsInvalidRecipient() {
        assertThatThrownBy(() -> new Email("abc", "Mời dự thi", "<p>Xin chào</p>"))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void rejectsMultilineSubject() {
        assertThatThrownBy(() -> new Email("student@example.com", "Mời\r\nBcc: x@y.com", "<p>Xin chào</p>"))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
