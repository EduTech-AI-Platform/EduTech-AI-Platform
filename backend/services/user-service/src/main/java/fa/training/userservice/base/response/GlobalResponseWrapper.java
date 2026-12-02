package fa.training.userservice.base.response;

import fa.training.userservice.exception.error.ErrorResponse;
import fa.training.userservice.exception.error.ValidationErrorResponse;
import fa.training.userservice.security.JwksController;
import fa.training.userservice.system.auth.verify.VerificationController;
import fa.training.userservice.usermanagement.internal.InternalUserController;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.core.MethodParameter;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.converter.StringHttpMessageConverter;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpResponse;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;

@RestControllerAdvice
@RequiredArgsConstructor
public class GlobalResponseWrapper implements ResponseBodyAdvice<Object> {

    private final ObjectMapper objectMapper;

    @Override
    public boolean supports(MethodParameter returnType, Class<? extends HttpMessageConverter<?>> converterType) {
        String className = returnType.getDeclaringClass().getName();
        if (className.contains("org.springdoc") || className.contains("swagger")) {
            return false;
        }
        if (returnType.getDeclaringClass().equals(VerificationController.class)
                || returnType.getDeclaringClass().equals(JwksController.class)
                || returnType.getDeclaringClass().equals(InternalUserController.class)) {
            return false;
        }
        return true;
    }

    @Override
    public Object beforeBodyWrite(
            Object body,
            MethodParameter returnType,
            MediaType selectedContentType,
            Class<? extends HttpMessageConverter<?>> selectedConverterType,
            ServerHttpRequest request,
            ServerHttpResponse response
    ) {
        String path = request.getURI().getPath();
        if (path.contains("/v3/api-docs") || path.contains("/swagger-ui")) {
            return body;
        }

        if (body instanceof Resource || body instanceof byte[]) {
            return body;
        }

        if (body instanceof ApiResponse) {
            return body;
        }

        int statusCode = HttpStatus.OK.value();
        if (response instanceof ServletServerHttpResponse servletResponse) {
            statusCode = servletResponse.getServletResponse().getStatus();
        }

        if (statusCode == HttpStatus.NO_CONTENT.value()) {
            return null;
        }

        if (body instanceof ErrorResponse errorResponse) {
            return ApiResponse.error(errorResponse.status(), errorResponse.message());
        }

        if (body instanceof ValidationErrorResponse validationError) {
            return ApiResponse.error(statusCode, validationError.getMessage(), validationError.getErrors());
        }

        ApiResponse<Object> apiResponse = ApiResponse.<Object>builder()
                .status(statusCode)
                .message("Success")
                .data(body)
                .build();

        if (selectedConverterType.equals(StringHttpMessageConverter.class) || body instanceof String) {
            try {
                response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
                return objectMapper.writeValueAsString(apiResponse);
            } catch (JsonProcessingException e) {
                return body;
            }
        }

        return apiResponse;
    }
}
