package fa.training.courseservice.base.dataio.exporter.resolver;

import fa.training.courseservice.base.dataio.exporter.metadata.ExportFieldMeta;
import lombok.extern.slf4j.Slf4j;
import org.hibernate.Hibernate;
import org.springframework.stereotype.Component;
import org.springframework.util.ReflectionUtils;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.Collection;
import java.util.Objects;
import java.util.stream.Collectors;

@Slf4j
@Component
public class RelationResolverEngine {

    public Object resolve(Object value, ExportFieldMeta meta) {

        if (value == null) return "";

        if (value instanceof Collection<?> col) {
            return col.stream()
                    .map(item -> resolvePath(item, meta.path()))
                    .filter(Objects::nonNull)
                    .map(Object::toString)
                    .collect(Collectors.joining(meta.separator()));
        }

        Object result = resolvePath(value, meta.path());
        return result != null ? result : "";
    }

    private Object resolvePath(Object obj, String path) {

        if (obj == null || path == null || path.isBlank())
            return obj;

        try {
            Object current = Hibernate.unproxy(obj);

            for (String part : path.split("\\.")) {
                if (current == null) return null;
                current = Hibernate.unproxy(current);

                // 1. Try getter method: getXxx()
                String getterName = "get" + Character.toUpperCase(part.charAt(0)) + part.substring(1);
                Method method = ReflectionUtils.findMethod(current.getClass(), getterName);
                if (method != null) {
                    ReflectionUtils.makeAccessible(method);
                    current = method.invoke(current);
                    continue;
                }

                // 2. Try boolean getter: isXxx()
                String isGetterName = "is" + Character.toUpperCase(part.charAt(0)) + part.substring(1);
                Method isMethod = ReflectionUtils.findMethod(current.getClass(), isGetterName);
                if (isMethod != null) {
                    ReflectionUtils.makeAccessible(isMethod);
                    current = isMethod.invoke(current);
                    continue;
                }

                // 3. Fallback to field reflection (searches class hierarchy)
                Field f = ReflectionUtils.findField(current.getClass(), part);
                if (f != null) {
                    ReflectionUtils.makeAccessible(f);
                    current = f.get(current);
                } else {
                    log.warn("Cannot find getter or field for property '{}' on class {}", part, current.getClass().getName());
                    return null;
                }
            }

            return current;

        } catch (Exception e) {
            log.warn("Error resolving relation path '{}' on object {}: {}", path, obj, e.getMessage());
            return null;
        }
    }
}
