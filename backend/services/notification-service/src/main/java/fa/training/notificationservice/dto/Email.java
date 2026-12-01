package fa.training.notificationservice.dto;

import java.util.regex.Pattern;

public record Email(String to, String subject, String body) {
    private final static Pattern SIMPLE_ADDRESS = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    public Email {
        if (to == null || !SIMPLE_ADDRESS.matcher(to.strip()).matches()) {
            throw new IllegalArgumentException("Recipient address is invalid");
        }
        if(subject == null || subject.isBlank() || subject.contains("\n") || subject.contains("\r")) {
            throw new IllegalArgumentException("Subject is required and must be a single line");
        }
        if(body == null || body.isBlank()) {
            throw new IllegalArgumentException("Body is required");
        }
        to = to.strip();
    }
}
