package fa.training.courseservice.base.dataio.importer.result;

import fa.training.courseservice.base.dataio.importer.annotation.ImportField;
import jakarta.persistence.Column;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.PersistenceException;
import org.springframework.dao.DataAccessException;

import java.lang.reflect.Field;
import java.sql.SQLException;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Turns an exception thrown while importing one row into a message that is safe to show to users.
 * Database errors (constraint violations, SQL text) are never passed through as-is.
 */
public final class ImportErrorMessages {

    private static final Pattern PG_DUPLICATE_KEY = Pattern.compile("Key \\(([^)]+)\\)=\\(([^)]*)\\) already exists");
    private static final Pattern PG_NOT_NULL_COLUMN = Pattern.compile("null value in column \"([^\"]+)\"");

    private ImportErrorMessages() {
    }

    public static String toUserMessage(Throwable error, Class<?> entityClass) {
        if (!isDatabaseFailure(error)) {
            String message = error.getMessage();
            return message == null || message.isBlank() ? "Invalid row data." : message;
        }

        String detail = collectMessages(error);
        String normalized = detail.toLowerCase(Locale.ROOT);

        if (normalized.contains("duplicate key") || normalized.contains("unique")
                || normalized.contains("duplicate entry")) {
            Matcher matcher = PG_DUPLICATE_KEY.matcher(detail);
            if (matcher.find()) {
                String label = labelForColumn(entityClass, matcher.group(1));
                if (label != null) {
                    return label + " '" + matcher.group(2) + "' already exists.";
                }
            }
            return "A record with the same unique value already exists.";
        }

        if (normalized.contains("not-null") || normalized.contains("cannot be null")
                || normalized.contains("null not allowed")) {
            Matcher matcher = PG_NOT_NULL_COLUMN.matcher(detail);
            if (matcher.find()) {
                String label = labelForColumn(entityClass, matcher.group(1));
                if (label != null) {
                    return label + " is required.";
                }
            }
            return "A required value is missing.";
        }

        if (normalized.contains("value too long") || normalized.contains("data too long")) {
            return "One of the values is too long.";
        }

        if (normalized.contains("foreign key")) {
            return "A referenced record is invalid or no longer exists.";
        }

        return "This row could not be saved. Please check its data.";
    }

    public static boolean isDatabaseFailure(Throwable error) {
        for (Throwable current = error; current != null; current = next(current)) {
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

    private static String collectMessages(Throwable error) {
        StringBuilder builder = new StringBuilder();
        for (Throwable current = error; current != null; current = next(current)) {
            if (current.getMessage() != null) {
                builder.append(current.getMessage()).append('\n');
            }
        }
        return builder.toString();
    }

    private static Throwable next(Throwable current) {
        Throwable cause = current.getCause();
        return cause == current ? null : cause;
    }

    /** Finds the import column label (e.g. "Department Code") for a database column name (e.g. "code"). */
    private static String labelForColumn(Class<?> entityClass, String columnName) {
        if (entityClass == null || columnName == null) {
            return null;
        }
        String target = columnName.trim().replace("\"", "");
        for (Class<?> type = entityClass; type != null && type != Object.class; type = type.getSuperclass()) {
            for (Field field : type.getDeclaredFields()) {
                ImportField importField = field.getAnnotation(ImportField.class);
                if (importField != null && target.equalsIgnoreCase(columnNameOf(field))) {
                    return importField.name();
                }
            }
        }
        return null;
    }

    private static String columnNameOf(Field field) {
        Column column = field.getAnnotation(Column.class);
        if (column != null && !column.name().isBlank()) {
            return column.name();
        }
        JoinColumn joinColumn = field.getAnnotation(JoinColumn.class);
        if (joinColumn != null && !joinColumn.name().isBlank()) {
            return joinColumn.name();
        }
        return field.getName().replaceAll("([a-z0-9])([A-Z])", "$1_$2").toLowerCase(Locale.ROOT);
    }
}
