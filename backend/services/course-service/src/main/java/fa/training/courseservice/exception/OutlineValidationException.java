package fa.training.courseservice.exception;

import lombok.Getter;

import java.util.List;
import java.util.Map;

@Getter
public class OutlineValidationException extends RuntimeException {

    private final Map<String, List<String>> errors;

    public OutlineValidationException(String message, Map<String, List<String>> errors) {
        super(message);
        this.errors = errors;
    }

    public OutlineValidationException(Map<String, List<String>> errors) {
        super("Outline validation failed");
        this.errors = errors;
    }
}

