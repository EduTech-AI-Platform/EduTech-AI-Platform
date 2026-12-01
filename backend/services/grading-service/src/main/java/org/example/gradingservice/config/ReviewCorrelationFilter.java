package org.example.gradingservice.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.UUID;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class ReviewCorrelationFilter extends OncePerRequestFilter {
    private static final Object TRANSACTION_KEY = new Object();
    public static final String KEY = "correlationId";
    public static final String HEADER = "X-Correlation-ID";

    public static String current() {
        String value = MDC.get(KEY);
        if (value != null) return value;
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            Object existing = TransactionSynchronizationManager.getResource(TRANSACTION_KEY);
            if (existing instanceof String correlation) return correlation;
            String generated = UUID.randomUUID().toString();
            TransactionSynchronizationManager.bindResource(TRANSACTION_KEY, generated);
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void suspend() { TransactionSynchronizationManager.unbindResourceIfPossible(TRANSACTION_KEY); }
                @Override public void resume() { TransactionSynchronizationManager.bindResource(TRANSACTION_KEY, generated); }
                @Override public void afterCompletion(int status) {
                    TransactionSynchronizationManager.unbindResourceIfPossible(TRANSACTION_KEY);
                }
            });
            return generated;
        }
        return UUID.randomUUID().toString();
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String supplied = request.getHeader(HEADER);
        String id = supplied != null && supplied.matches("[A-Za-z0-9._-]{1,100}")
                ? supplied : UUID.randomUUID().toString();
        String previous = MDC.get(KEY);
        MDC.put(KEY, id);
        response.setHeader(HEADER, id);
        try {
            chain.doFilter(request, response);
        } finally {
            if (previous == null) MDC.remove(KEY); else MDC.put(KEY, previous);
        }
    }
}
