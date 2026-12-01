package fa.training.notificationservice.service.impl;

import fa.training.notificationservice.dto.Email;
import fa.training.notificationservice.exception.EmailTemplateException;
import fa.training.notificationservice.service.EmailTemplateRenderer;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class EmailTemplateRendererImpl implements EmailTemplateRenderer {

    private final Map<String, String> cache = new ConcurrentHashMap<>();

    private static final Pattern TEMPLATE_KEY = Pattern.compile("^[a-z0-9][a-z0-9-]{0,99}$");
    private static final Pattern PLACEHOLDER = Pattern.compile("\\{\\{\\s*([A-Za-z0-9_.-]+)\\s*}}");
    @Override
    public Email render(String templateKey, int templateVersion, String recipient, Map<String, String> variables) {
        if (templateKey == null || !TEMPLATE_KEY.matcher(templateKey).matches()) {
            throw new EmailTemplateException("Invalid template key");
        }
        if (templateVersion < 1) {
            throw new EmailTemplateException("Invalid template version");
        }
        String base = "templates/email-templates/" + templateKey + "/v" + templateVersion + "/";
        String subject = fill(load(base + "subject.txt"), variables, false).strip();
        String body = fill(load(base + "body.html"), variables, true);
        return new Email(recipient, subject, body);
    }

    private String load(String path) {
        return cache.computeIfAbsent(path, key -> {
            ClassPathResource resource = new ClassPathResource(key);
            if (!resource.exists()) {
                throw new EmailTemplateException("Template not found: " + key);
            }
            try (InputStream in = resource.getInputStream()) {
                return new String(in.readAllBytes(), StandardCharsets.UTF_8);
            } catch (IOException ex) {
                throw new EmailTemplateException("Cannot read template: " + key, ex);
            }
        });
    }

    private String fill(String template, Map<String, String> variables, boolean html) {
        Matcher matcher = PLACEHOLDER.matcher(template);
        return matcher.replaceAll(match -> {
            String name = match.group(1);
            String value = variables.get(name);
            if (value == null) {
                throw new EmailTemplateException("Missing template variable: " + name);
            }
            String safe = html ? HtmlUtils.htmlEscape(value) : value.replaceAll("[\\r\\n]+", " ");
            return Matcher.quoteReplacement(safe);
        });
    }
}
