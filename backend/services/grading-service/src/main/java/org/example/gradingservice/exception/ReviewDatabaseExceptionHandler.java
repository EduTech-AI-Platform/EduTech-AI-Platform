package org.example.gradingservice.exception;

import org.example.gradingservice.controller.AnswerReviewController;
import org.example.gradingservice.exception.error.ErrorResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.CannotCreateTransactionException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import java.time.LocalDateTime;

@Order(Ordered.HIGHEST_PRECEDENCE)
@RestControllerAdvice(assignableTypes = AnswerReviewController.class)
public class ReviewDatabaseExceptionHandler {
    @ExceptionHandler({CannotCreateTransactionException.class, DataAccessResourceFailureException.class})
    public ResponseEntity<ErrorResponse> unavailable(RuntimeException exception) {
        return ResponseEntity.status(503).body(new ErrorResponse(503,
                "Review database is temporarily unavailable. Please retry shortly.", LocalDateTime.now()));
    }
}
