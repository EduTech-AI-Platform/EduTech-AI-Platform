package fa.training.courseservice.exception;

import fa.training.courseservice.exception.error.ErrorResponse;
import fa.training.courseservice.exception.error.ValidationErrorResponse;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.LockedException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import jakarta.persistence.OptimisticLockException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import jakarta.persistence.PersistenceException;
import java.sql.SQLException;
import org.springframework.web.HttpRequestMethodNotSupportedException;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(AccountLockedException.class)
    public ResponseEntity<ErrorResponse> handleAccountLockedException(AccountLockedException ex) {
        log.warn("[423] AccountLocked: {}", ex.getMessage());
        ErrorResponse error = new ErrorResponse(
                423,
                ex.getMessage(),
                LocalDateTime.now());
        return ResponseEntity.status(423).body(error);
    }

    @ExceptionHandler(LockedException.class)
    public ResponseEntity<ErrorResponse> handleLockedException(LockedException ex) {
        log.warn("[423] LockedException: {}", ex.getMessage());
        ErrorResponse error = new ErrorResponse(
                423,
                "Tài khoản đã bị tạm khóa do nhập sai mật khẩu quá 5 lần. Vui lòng thử lại sau.",
                LocalDateTime.now());
        return ResponseEntity.status(423).body(error);
    }

    @ExceptionHandler(DisabledException.class)
    public ResponseEntity<ErrorResponse> handleDisabledException(DisabledException ex) {
        log.warn("[403] DisabledException: {}", ex.getMessage());
        ErrorResponse error = new ErrorResponse(
                HttpStatus.FORBIDDEN.value(),
                "Tài khoản đã bị vô hiệu hóa hoặc đình chỉ hoạt động.",
                LocalDateTime.now());
        return new ResponseEntity<>(error, HttpStatus.FORBIDDEN);
    }

    @ExceptionHandler({
            ConflictException.class,
            org.springframework.orm.ObjectOptimisticLockingFailureException.class,
            jakarta.persistence.OptimisticLockException.class
    })
    public ResponseEntity<ErrorResponse> handleConflictException(Exception ex) {
        log.warn("[409] Conflict: {}", ex.getMessage());
        String msg = (ex instanceof ConflictException)
                ? ex.getMessage()
                : "Training program has been modified by another user. Please reload and try again.";
        ErrorResponse error = new ErrorResponse(
                HttpStatus.CONFLICT.value(),
                msg,
                LocalDateTime.now());
        return new ResponseEntity<>(error, HttpStatus.CONFLICT);
    }

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<ErrorResponse> handleResourceNotFoundException(ResourceNotFoundException ex) {
        log.warn("[404] ResourceNotFound: {}", ex.getMessage());
        ErrorResponse error = new ErrorResponse(
                HttpStatus.NOT_FOUND.value(),
                ex.getMessage(),
                LocalDateTime.now());
        return new ResponseEntity<>(error, HttpStatus.NOT_FOUND);
    }

    @ExceptionHandler(AiServiceUnavailableException.class)
    public ResponseEntity<ErrorResponse> handleAiServiceUnavailable(AiServiceUnavailableException ex) {
        log.warn("[503] AiServiceUnavailable: {}", ex.getMessage());
        ErrorResponse error = new ErrorResponse(
                HttpStatus.SERVICE_UNAVAILABLE.value(),
                ex.getMessage(),
                LocalDateTime.now());
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(error);
    }

    @ExceptionHandler(AiBadGatewayException.class)
    public ResponseEntity<ErrorResponse> handleAiBadGateway(AiBadGatewayException ex) {
        log.warn("[502] AiBadGateway: {}", ex.getMessage());
        ErrorResponse error = new ErrorResponse(
                HttpStatus.BAD_GATEWAY.value(),
                ex.getMessage(),
                LocalDateTime.now());
        return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(error);
    }

    @ExceptionHandler(OutlineValidationException.class)
    public ResponseEntity<ValidationErrorResponse> handleOutlineValidation(OutlineValidationException ex) {
        log.warn("[422] OutlineValidation: {}", ex.getMessage());
        String message = extractPrimaryErrorMessage(ex.getErrors(), ex.getMessage());
        ValidationErrorResponse response = new ValidationErrorResponse(message, ex.getErrors());
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY).body(response);
    }

//    @ExceptionHandler(org.springframework.orm.ObjectOptimisticLockingFailureException.class)
//    public ResponseEntity<ErrorResponse> handleConcurrentAccountUpdate(org.springframework.orm.ObjectOptimisticLockingFailureException ex) {
//        return ResponseEntity.status(HttpStatus.CONFLICT).body(new ErrorResponse(
//                HttpStatus.CONFLICT.value(), "This record changed. Refresh and try again.", LocalDateTime.now()));
//    }

    @ExceptionHandler(AccountStateConflictException.class)
    public ResponseEntity<ErrorResponse> handleAccountStateConflict(AccountStateConflictException ex) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(new ErrorResponse(
                HttpStatus.CONFLICT.value(), ex.getMessage(), LocalDateTime.now()));
    }

    @ExceptionHandler(BadRequestException.class)
    public ResponseEntity<ErrorResponse> handleBadRequestException(BadRequestException ex) {
        log.warn("[400] BadRequest: {}", ex.getMessage());
        ErrorResponse error = new ErrorResponse(
                HttpStatus.BAD_REQUEST.value(),
                ex.getMessage(),
                LocalDateTime.now());
        return new ResponseEntity<>(error, HttpStatus.BAD_REQUEST);
    }

    @ExceptionHandler(BadCredentialsException.class)
    public ResponseEntity<ErrorResponse> handleBadCredentialsException(BadCredentialsException ex) {
        log.warn("[401] BadCredentials: {}", ex.getMessage());
        String message = (ex.getMessage() != null && !ex.getMessage().isBlank())
                ? ex.getMessage()
                : "Invalid email or password";
        ErrorResponse error = new ErrorResponse(
                HttpStatus.UNAUTHORIZED.value(),
                message,
                LocalDateTime.now());
        return new ResponseEntity<>(error, HttpStatus.UNAUTHORIZED);
    }

    @ExceptionHandler(org.springframework.web.server.ResponseStatusException.class)
    public ResponseEntity<ErrorResponse> handleResponseStatusException(org.springframework.web.server.ResponseStatusException ex) {
        log.warn("[{}] ResponseStatusException: {}", ex.getStatusCode().value(), ex.getReason());
        ErrorResponse error = new ErrorResponse(
                ex.getStatusCode().value(),
                ex.getReason() != null ? ex.getReason() : ex.getMessage(),
                LocalDateTime.now());
        return ResponseEntity.status(ex.getStatusCode()).body(error);
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ErrorResponse> handleAccessDeniedException(AccessDeniedException ex) {
        ErrorResponse error = new ErrorResponse(
                HttpStatus.FORBIDDEN.value(),
                (ex.getMessage() != null && !ex.getMessage().isBlank()) ? ex.getMessage() : "You don't have permission to access this resource",
                LocalDateTime.now());
        return new ResponseEntity<>(error, HttpStatus.FORBIDDEN);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ValidationErrorResponse> handleValidation(MethodArgumentNotValidException ex) {

        Map<String, List<String>> errors = new HashMap<>();

        for (FieldError fieldError : ex.getBindingResult().getFieldErrors()) {

            errors.computeIfAbsent(
                    fieldError.getField(),
                    key -> new ArrayList<>()
            ).add(fieldError.getDefaultMessage());
        }

        String message = extractPrimaryErrorMessage(errors, "Validation failed");
        ValidationErrorResponse response = new ValidationErrorResponse(
                message,
                errors
        );

        return ResponseEntity.badRequest().body(response);
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ValidationErrorResponse> handleConstraintViolation(ConstraintViolationException ex) {

        Map<String, List<String>> errors = new HashMap<>();

        for (ConstraintViolation<?> violation : ex.getConstraintViolations()) {

            String field = violation.getPropertyPath().toString();

            errors.computeIfAbsent(field, k -> new ArrayList<>())
                    .add(violation.getMessage());
        }

        String message = extractPrimaryErrorMessage(errors, "Validation failed");
        ValidationErrorResponse response =
                new ValidationErrorResponse(message, errors);

        return ResponseEntity.badRequest().body(response);
    }

    @ExceptionHandler(BusinessValidationException.class)
    public ResponseEntity<ValidationErrorResponse> handleBusiness(BusinessValidationException ex) {

        String message = extractPrimaryErrorMessage(ex.getErrors(), "Validation failed");
        ValidationErrorResponse response =
                new ValidationErrorResponse(message, ex.getErrors());

        return ResponseEntity.badRequest().body(response);
    }

    @ExceptionHandler(org.springframework.web.HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ErrorResponse> handleMethodNotSupported(
            HttpRequestMethodNotSupportedException ex) {
        log.warn("[405] MethodNotAllowed: {}", ex.getMessage());
        ErrorResponse error = new ErrorResponse(
                HttpStatus.METHOD_NOT_ALLOWED.value(),
                ex.getMessage(),
                LocalDateTime.now());
        return new ResponseEntity<>(error, HttpStatus.METHOD_NOT_ALLOWED);
    }

    @ExceptionHandler(DataAccessException.class)
    public ResponseEntity<ErrorResponse> handleDataAccessException(DataAccessException ex) {
        log.error("Database operation failed while handling a request", ex);
        return internalErrorResponse();
    }

    private String extractPrimaryErrorMessage(Map<String, List<String>> errors, String fallback) {
        if (errors == null || errors.isEmpty()) {
            return fallback;
        }
        List<String> allMessages = errors.values().stream()
                .filter(java.util.Objects::nonNull)
                .flatMap(List::stream)
                .filter(m -> m != null && !m.isBlank())
                .distinct()
                .toList();
        if (allMessages.isEmpty()) {
            return fallback;
        }
        if (allMessages.size() == 1) {
            return allMessages.get(0);
        }
        return String.join(". ", allMessages);
    }


    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleGlobalException(Exception ex) {
        log.error("Unhandled request failure", ex);
        return internalErrorResponse();
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ErrorResponse> handleIllegalArgumentException(IllegalArgumentException ex) {
        ErrorResponse error = new ErrorResponse(
                HttpStatus.BAD_REQUEST.value(),
                ex.getMessage(),
                LocalDateTime.now());
        return new ResponseEntity<>(error, HttpStatus.BAD_REQUEST);
    }

    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<ErrorResponse> handleRuntimeException(RuntimeException ex) {
        if (isDatabaseFailure(ex)) {
            log.error("Database operation failed while handling a request", ex);
            return internalErrorResponse();
        }

        ex.printStackTrace();
        ErrorResponse error = new ErrorResponse(
                HttpStatus.BAD_REQUEST.value(),
                ex.getMessage(),
                LocalDateTime.now());
        return new ResponseEntity<>(error, HttpStatus.BAD_REQUEST);
    }

    private ResponseEntity<ErrorResponse> internalErrorResponse() {
        ErrorResponse error = new ErrorResponse(
                HttpStatus.INTERNAL_SERVER_ERROR.value(),
                "The server could not complete this request. Please try again.",
                LocalDateTime.now());
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error);
    }

    private boolean isDatabaseFailure(Throwable exception) {
        for (Throwable current = exception; current != null && current.getCause() != current; current = current.getCause()) {
            if (current instanceof DataAccessException
                    || current instanceof PersistenceException
                    || current instanceof SQLException) {
                return true;
            }

            String message = current.getMessage();
            if (message != null) {
                String normalized = message.toLowerCase(Locale.ROOT);
                if (normalized.contains("could not execute statement")
                        || normalized.contains("sql statement:")
                        || normalized.contains("sql [")
                        || normalized.contains("sqlstate")
                        || normalized.contains("constraint [")) {
                    return true;
                }
            }
        }
        return false;
    }
}
