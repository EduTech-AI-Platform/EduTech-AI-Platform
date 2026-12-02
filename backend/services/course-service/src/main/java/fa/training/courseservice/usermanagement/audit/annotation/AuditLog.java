package fa.training.courseservice.usermanagement.audit.annotation;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface AuditLog {
    String action() default "";
    String module() default "";
    String object() default "";
    String description() default "";
    Class<?> entity() default Void.class;
    String getter() default "id";
}
