package fa.training.userservice.common.email;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.thymeleaf.context.Context;
import org.thymeleaf.spring6.SpringTemplateEngine;

import java.nio.charset.StandardCharsets;
import java.util.Map;

@Slf4j
@Service
public class EmailService {

    private final JavaMailSender mailSender;
    private final SpringTemplateEngine templateEngine;
    private final String fromAddress;
    private final BrevoEmailService brevoEmailService;

    @Autowired
    public EmailService(
            JavaMailSender mailSender,
            SpringTemplateEngine templateEngine,
            @Value("${app.mail.from}") String fromAddress,
            @Autowired(required = false) BrevoEmailService brevoEmailService
    ) {
        this.mailSender = mailSender;
        this.templateEngine = templateEngine;
        this.fromAddress = fromAddress;
        this.brevoEmailService = brevoEmailService;
    }

    public EmailService(
            JavaMailSender mailSender,
            SpringTemplateEngine templateEngine,
            String fromAddress
    ) {
        this(mailSender, templateEngine, fromAddress, null);
    }

    public void sendTemplate(String to, String subject, String templateName, Map<String, ?> variables) {
        Context context = new Context();
        variables.forEach(context::setVariable);
        String htmlContent = templateEngine.process(templateName, context);
        sendHtml(to, subject, htmlContent);
    }

    public void sendHtml(String to, String subject, String htmlContent) {
    try {
        sendViaPrimary(to, subject, htmlContent);
    } catch (Exception primaryException) {
        log.warn(
                "Primary email delivery to {} failed. Evaluating Brevo fallback.",
                to,
                primaryException
        );

        if (brevoEmailService != null && brevoEmailService.isConfigured()) {
            try {
                brevoEmailService.sendHtml(to, subject, htmlContent);

                log.info(
                        "Email delivered to {} via Brevo fallback",
                        to
                );

                return;
            } catch (Exception brevoException) {
                log.error(
                        "Brevo fallback delivery to {} also failed.",
                        to,
                        brevoException
                );

                primaryException.addSuppressed(brevoException);
            }
        } else {
            log.warn(
                    "Brevo fallback is unavailable because it is not configured."
            );
        }

        throw new EmailDeliveryException(
                "Could not send email",
                primaryException
        );
    }
}

    private void sendViaPrimary(String to, String subject, String htmlContent) throws MessagingException, MailException {
        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
        helper.setFrom(fromAddress);
        helper.setTo(to);
        helper.setSubject(subject);
        helper.setText(htmlContent, true);
        mailSender.send(message);
    }
}
