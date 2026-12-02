package fa.training.userservice.usermanagement.audit.aspect;

import fa.training.userservice.init.annotation.ResourcePermission;
import fa.training.userservice.usermanagement.audit.Audit;
import fa.training.userservice.usermanagement.audit.AuditRepository;
import fa.training.userservice.usermanagement.audit.annotation.AuditLog;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.servlet.http.HttpServletRequest;
import lombok.AccessLevel;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.reflect.MethodSignature;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.expression.MethodBasedEvaluationContext;
import org.springframework.core.DefaultParameterNameDiscoverer;
import org.springframework.core.ParameterNameDiscoverer;
import org.springframework.expression.ExpressionParser;
import org.springframework.expression.spel.standard.SpelExpressionParser;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.lang.reflect.Method;

@Slf4j
@Aspect
@Component
@FieldDefaults(level = AccessLevel.PRIVATE)
public class AuditAspect {

    final AuditRepository auditRepository;
    final HttpServletRequest request;

    @PersistenceContext
    EntityManager entityManager;

    final ExpressionParser expressionParser = new SpelExpressionParser();
    final ParameterNameDiscoverer parameterNameDiscoverer = new DefaultParameterNameDiscoverer();
    final ObjectMapper objectMapper;

    @Autowired
    public AuditAspect(AuditRepository auditRepository, HttpServletRequest request, @Autowired(required = false) ObjectMapper objectMapper) {
        this.auditRepository = auditRepository;
        this.request = request;
        if (objectMapper != null) {
            this.objectMapper = objectMapper.copy();
        } else {
            this.objectMapper = new ObjectMapper();
        }
        this.objectMapper.registerModule(new JavaTimeModule());
        this.objectMapper.disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
        this.objectMapper.disable(SerializationFeature.FAIL_ON_EMPTY_BEANS);
        this.objectMapper.disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
        this.objectMapper.setSerializationInclusion(JsonInclude.Include.NON_NULL);
    }

    @Around("@annotation(auditLog)")
    public Object handleAuditLog(ProceedingJoinPoint joinPoint, AuditLog auditLog) throws Throwable {
        String module = resolveModuleName(joinPoint.getTarget(), auditLog);
        String finalAction = resolveAction(module, auditLog.action(), joinPoint);
        Class<?> entityClass = resolveEntityClass(joinPoint.getTarget(), auditLog);
        String resolvedObject = resolveTargetObject(joinPoint, auditLog.object(), entityClass, auditLog.getter(), module);

        String beforeState = null;
        if (isStateChangeAction(finalAction)) {
            beforeState = captureBeforeState(joinPoint, entityClass, auditLog.object());
        }

        try {
            Object result = joinPoint.proceed();
            String afterState = captureAfterState(result, finalAction);
            String resolvedDescription = resolveDescription(auditLog.description(), finalAction, module, resolvedObject, null);
            saveAudit(module, finalAction, resolvedObject, "Success", beforeState, afterState, resolvedDescription);
            return result;
        } catch (Throwable e) {
            String resolvedDescription = resolveDescription(auditLog.description(), finalAction, module, resolvedObject, e);
            saveAudit(module, finalAction, resolvedObject, "Failed", beforeState, null, resolvedDescription);
            throw e;
        }
    }

    private String resolveModuleName(Object target, AuditLog auditLog) {
        if (auditLog != null && auditLog.module() != null && !auditLog.module().isBlank()) {
            return auditLog.module().toUpperCase();
        }
        return resolveFeatureName(target);
    }

    private Class<?> resolveEntityClass(Object target, AuditLog auditLog) {
        if (auditLog != null && auditLog.entity() != null && auditLog.entity() != Void.class) {
            return auditLog.entity();
        }
        if (target == null) {
            return null;
        }
        try {
            Method method = target.getClass().getMethod("getEntityClass");
            Object res = method.invoke(target);
            if (res instanceof Class<?> c) {
                return c;
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private boolean isStateChangeAction(String action) {
        if (action == null) {
            return false;
        }
        return action.endsWith("_UPDATE") || action.endsWith("_DELETE") || action.endsWith("_STATUS")
                || action.contains("REVOKE") || action.contains("SUSPEND") || action.contains("DEACTIVATE");
    }

    private String captureBeforeState(ProceedingJoinPoint joinPoint, Class<?> entityClass, String objectExpr) {
        if (entityClass == null || entityManager == null) {
            return null;
        }
        try {
            Object evaluatedId = (objectExpr != null && !objectExpr.isBlank()) ? evaluateSpel(joinPoint, objectExpr) : null;
            if (evaluatedId == null) {
                for (Object arg : joinPoint.getArgs()) {
                    if (arg instanceof Long || arg instanceof Integer || arg instanceof String) {
                        evaluatedId = arg;
                        break;
                    }
                }
            }
            if (evaluatedId != null) {
                Object entity = entityManager.find(entityClass, evaluatedId);
                if (entity != null) {
                    return serializeState(entity);
                }
            }
        } catch (Exception e) {
            log.debug("Could not capture beforeState: {}", e.getMessage());
        }
        return null;
    }

    private String captureAfterState(Object result, String action) {
        if (action != null && action.endsWith("_DELETE")) {
            return "{\"deleted\":true}";
        }
        if (result == null) {
            return null;
        }
        Object body = result;
        if (result instanceof ResponseEntity<?> re) {
            body = re.getBody();
        }
        return serializeState(body);
    }

    private String serializeState(Object obj) {
        if (obj == null) {
            return null;
        }
        try {
            String json = objectMapper.writeValueAsString(obj);
            if (json.length() > 5000) {
                return json.substring(0, 5000);
            }
            return json;
        } catch (Exception e) {
            return obj.toString();
        }
    }

    private String resolveAction(String feature, String action, ProceedingJoinPoint joinPoint) {
        if (action == null || action.isBlank()) {
            MethodSignature signature = (MethodSignature) joinPoint.getSignature();
            return feature + "_" + signature.getName().toUpperCase();
        }
        if (action.equals("CREATE") || action.equals("UPDATE") || action.equals("DELETE")
                || action.equals("IMPORT") || action.equals("EXPORT") || action.equals("READ")) {
            return feature + "_" + action;
        }
        return action;
    }

    private String resolveFeatureName(Object target) {
        if (target == null) {
            return "SYSTEM";
        }
        Class<?> targetClass = target.getClass();

        try {
            Method getEntityClassMethod = targetClass.getMethod("getEntityClass");
            Class<?> entityClass = (Class<?>) getEntityClassMethod.invoke(target);
            if (entityClass != null) {
                ResourcePermission perm = entityClass.getAnnotation(ResourcePermission.class);
                if (perm != null && !perm.value().isBlank()) {
                    return perm.value().toUpperCase();
                }
                return entityClass.getSimpleName().toUpperCase();
            }
        } catch (Exception ignored) {
        }

        ResourcePermission perm = targetClass.getAnnotation(ResourcePermission.class);
        if (perm != null && !perm.value().isBlank()) {
            return perm.value().toUpperCase();
        }

        String simpleName = targetClass.getSimpleName();
        int proxyIndex = simpleName.indexOf("$$");
        if (proxyIndex != -1) {
            simpleName = simpleName.substring(0, proxyIndex);
        }
        if (simpleName.endsWith("Controller")) {
            simpleName = simpleName.substring(0, simpleName.length() - "Controller".length());
        }
        return simpleName.replaceAll("([a-z])([A-Z])", "$1_$2").toUpperCase();
    }

    private String resolveTargetObject(ProceedingJoinPoint joinPoint, String explicitObject, Class<?> entityClass, String getterName, String module) {
        if (explicitObject == null || explicitObject.isBlank()) {
            return module != null ? "[" + module + "]" : "N/A";
        }

        Object evaluatedValue = evaluateSpel(joinPoint, explicitObject);
        if (evaluatedValue == null) {
            return "N/A";
        }

        if (entityClass != null && entityClass != Void.class && entityManager != null) {
            try {
                Object entityInstance = entityManager.find(entityClass, evaluatedValue);
                if (entityInstance != null) {
                    if (getterName != null && !getterName.isBlank()) {
                        String val = invokeGetter(entityInstance, getterName);
                        if (val != null) {
                            return truncateObject(module + " #" + evaluatedValue + " (" + val + ")");
                        }
                    }
                    String displayName = extractDisplayName(entityInstance);
                    if (displayName != null) {
                        return truncateObject(module + " #" + evaluatedValue + " (" + displayName + ")");
                    }
                    return truncateObject(module + " #" + evaluatedValue);
                }
            } catch (Exception e) {
                log.warn("Could not query entity {} with id {}: {}", entityClass.getSimpleName(), evaluatedValue, e.getMessage());
            }
        }

        if (getterName != null && !getterName.isBlank()) {
            String val = invokeGetter(evaluatedValue, getterName);
            if (val != null) {
                return truncateObject(val);
            }
        }

        String displayName = extractDisplayName(evaluatedValue);
        if (displayName != null) {
            return truncateObject(module + ": " + displayName);
        }

        if (evaluatedValue instanceof Number) {
            return truncateObject(module + " #" + evaluatedValue);
        }

        return truncateObject(evaluatedValue.toString());
    }

    private Object evaluateSpel(ProceedingJoinPoint joinPoint, String expression) {
        if (!expression.startsWith("#")) {
            return expression;
        }
        try {
            MethodSignature signature = (MethodSignature) joinPoint.getSignature();
            Method method = signature.getMethod();
            Object[] args = joinPoint.getArgs();

            MethodBasedEvaluationContext context = new MethodBasedEvaluationContext(
                    joinPoint.getTarget(), method, args, parameterNameDiscoverer
            );

            return expressionParser.parseExpression(expression).getValue(context);
        } catch (Exception e) {
            log.warn("Could not evaluate SpEL expression: {}", expression);
            return expression;
        }
    }

    private String invokeGetter(Object obj, String getterName) {
        if (obj == null || getterName == null || getterName.isBlank()) {
            return null;
        }
        String methodName = getterName.startsWith("get")
                ? getterName
                : "get" + Character.toUpperCase(getterName.charAt(0)) + getterName.substring(1);

        try {
            Method method = obj.getClass().getMethod(methodName);
            Object result = method.invoke(obj);
            return result != null ? result.toString() : null;
        } catch (Exception e) {
            try {
                Method method = obj.getClass().getMethod(getterName);
                Object result = method.invoke(obj);
                return result != null ? result.toString() : null;
            } catch (Exception ignored) {
                return null;
            }
        }
    }

    private String extractDisplayName(Object obj) {
        if (obj == null || obj instanceof Number || obj instanceof Boolean) {
            return null;
        }
        try {
            String email = invokeGetter(obj, "email");
            String firstName = invokeGetter(obj, "firstName");
            String lastName = invokeGetter(obj, "lastName");
            String fullName = null;
            if (firstName != null || lastName != null) {
                fullName = ((firstName != null ? firstName : "") + " " + (lastName != null ? lastName : "")).trim();
            }

            String name = invokeGetter(obj, "name");
            if (name == null) name = invokeGetter(obj, "title");
            if (name == null) name = invokeGetter(obj, "username");
            if (name == null) name = invokeGetter(obj, "locationName");

            if (fullName != null && !fullName.isBlank()) {
                return (email != null && !email.isBlank()) ? fullName + " (" + email + ")" : fullName;
            }
            if (email != null && !email.isBlank()) {
                return email;
            }
            if (name != null && !name.isBlank()) {
                return name;
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private String resolveDescription(String explicitDescription, String action, String feature, String object, Throwable error) {
        if (error != null) {
            String errorMsg = error.getMessage();
            return (errorMsg != null && !errorMsg.isBlank()) ? errorMsg : error.getClass().getSimpleName();
        }

        if (explicitDescription != null && !explicitDescription.isBlank()) {
            return explicitDescription;
        }

        String targetInfo = (!"N/A".equals(object) && !object.isBlank()) ? " '" + object + "'" : "";

        if (action.endsWith("_CREATE")) {
            return "Created " + feature.toLowerCase() + targetInfo;
        } else if (action.endsWith("_UPDATE")) {
            return "Updated " + feature.toLowerCase() + targetInfo;
        } else if (action.endsWith("_DELETE")) {
            return "Deleted " + feature.toLowerCase() + targetInfo;
        } else if (action.endsWith("_IMPORT")) {
            return "Imported " + feature.toLowerCase() + " from file" + targetInfo;
        } else if (action.endsWith("_EXPORT")) {
            return "Exported " + feature.toLowerCase() + " data";
        } else if (action.contains("ASSIGN_ROLE")) {
            return "Updated role assignments for" + targetInfo;
        }

        return "Executed " + action + targetInfo;
    }

    private String truncateObject(String object) {
        if (object == null || object.isBlank()) {
            return "N/A";
        }
        return object.length() > 255 ? object.substring(0, 255) : object;
    }

    private void saveAudit(String module, String action, String object, String result,
                           String beforeState, String afterState, String description) {
        try {
            String currentActor = getCurrentActor();
            String clientIp = request != null ? request.getRemoteAddr() : "UNKNOWN";

            Audit audit = Audit.builder()
                    .module(module)
                    .actor(currentActor)
                    .action(action)
                    .object(object)
                    .result(result)
                    .beforeState(beforeState)
                    .afterState(afterState)
                    .description(description)
                    .ipAddress(clientIp)
                    .build();

            auditRepository.save(audit);
        } catch (Exception e) {
            log.error("Failed to save audit log: {}", e.getMessage());
        }
    }

    private String getCurrentActor() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getPrincipal())) {
            return auth.getName();
        }
        return "System/Anonymous";
    }
}
