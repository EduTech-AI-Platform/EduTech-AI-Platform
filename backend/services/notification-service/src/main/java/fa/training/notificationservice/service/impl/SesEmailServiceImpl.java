package fa.training.notificationservice.service.impl;

import fa.training.notificationservice.dto.Email;
import fa.training.notificationservice.service.EmailService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

@Service
public class SesEmailServiceImpl implements EmailService {

    private final JavaMailSender mailSender;
    private final String from;

    public SesEmailServiceImpl(JavaMailSender mailSender, @Value("${app.mail.from}") String from) {
        this.mailSender = mailSender;
        this.from = from;
    }

    @Override
    public void send(Email email) {
        mailSender.send(message -> {
            MimeMessageHelper helper = new MimeMessageHelper(message, "UTF-8");
            helper.setFrom(from);
            helper.setTo(email.to());
            helper.setSubject(email.subject());
            helper.setText(email.body(), true);
        });
    }
}
