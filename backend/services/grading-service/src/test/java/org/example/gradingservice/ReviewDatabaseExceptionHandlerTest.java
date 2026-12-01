package org.example.gradingservice;

import org.example.gradingservice.controller.AnswerReviewController;
import org.example.gradingservice.exception.ReviewDatabaseExceptionHandler;
import org.example.gradingservice.service.impl.ReviewManagementListService;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.CannotCreateTransactionException;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class ReviewDatabaseExceptionHandlerTest {
    @Test void databaseConnectionFailureIs503WithoutExposingConnectionDetails() throws Exception {
        ReviewManagementListService service = mock(ReviewManagementListService.class);
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new AnswerReviewController(null,null,null,null,null,service))
                .setControllerAdvice(new ReviewDatabaseExceptionHandler()).build();
        for (RuntimeException failure : new RuntimeException[]{
                new CannotCreateTransactionException("private-connection-details"),
                new DataAccessResourceFailureException("private-connection-details")}) {
            doThrow(failure).when(service).list(0,20);
            mvc.perform(get("/api/v1/answer-reviews/management/assignments"))
                    .andExpect(status().isServiceUnavailable())
                    .andExpect(jsonPath("$.message").value("Review database is temporarily unavailable. Please retry shortly."));
        }
    }
}
