package fa.training.userservice.base.dataio.importer.service;

import fa.training.userservice.base.dataio.importer.annotation.ImportField;
import fa.training.userservice.base.dataio.importer.annotation.ImportHash;
import fa.training.userservice.base.dataio.importer.mapper.GenericImportMapper;
import fa.training.userservice.base.dataio.importer.parser.FileParser;
import fa.training.userservice.base.dataio.importer.parser.ParserFactory;
import fa.training.userservice.base.dataio.importer.result.ImportErrorMessages;
import fa.training.userservice.base.dataio.importer.result.ImportPreviewResult;
import fa.training.userservice.base.dataio.importer.result.ImportResult;
import fa.training.userservice.base.dataio.importer.result.RowError;
import fa.training.userservice.exception.BadRequestException;
import jakarta.persistence.Column;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.extern.slf4j.Slf4j;
import fa.training.userservice.usermanagement.notification.UserAccountCreatedEvent;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserStatus;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.lang.reflect.Field;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Consumer;

@Slf4j
@Service
public class GenericImportService implements ImportService {

    private final ParserFactory parserFactory;
    private final GenericImportMapper mapper;
    private final PasswordEncoder passwordEncoder;
    private ApplicationEventPublisher eventPublisher;

    /** Used by the preview to check unique values against the database; may be null in plain unit tests. */
    @PersistenceContext
    private EntityManager entityManager;

    public GenericImportService(
            ParserFactory parserFactory,
            GenericImportMapper mapper,
            PasswordEncoder passwordEncoder
    ) {
        this.parserFactory = parserFactory;
        this.mapper = mapper;
        this.passwordEncoder = passwordEncoder;
    }

    @Autowired
    public GenericImportService(
            ParserFactory parserFactory,
            GenericImportMapper mapper,
            PasswordEncoder passwordEncoder,
            ApplicationEventPublisher eventPublisher
    ) {
        this(parserFactory, mapper, passwordEncoder);
        this.eventPublisher = eventPublisher;
    }

    @Override
    public <T, ID> ImportResult importFile(
            MultipartFile file,
            Class<T> entityClass,
            JpaRepository<T, ID> repository
    ) {
        return importFile(file, entityClass, repository, ignored -> {});
    }

    @Override
    public <T, ID> ImportResult importFile(
            MultipartFile file,
            Class<T> entityClass,
            JpaRepository<T, ID> repository,
            Consumer<T> validator
    ) {
        ImportResult result = new ImportResult();

        try {
            FileParser parser = parserFactory.getParser(file.getOriginalFilename());
            List<Map<String, String>> rows = parser.parse(file.getInputStream());
            int rowIndex = 2;

            for (Map<String, String> row : rows) {
                try {
                    T entity = mapper.map(row, entityClass);
                    prepareEntity(entity);
                    applyHash(entity);
                    validator.accept(entity);
                    T saved = repository.save(entity);
                    postProcess(saved);
                    result.setSuccessCount(result.getSuccessCount() + 1);
                } catch (Exception e) {
                    if (ImportErrorMessages.isDatabaseFailure(e)) {
                        log.warn("Import row {} of {} failed in the database", rowIndex, entityClass.getSimpleName(), e);
                    }
                    result.getErrors().add(new RowError(rowIndex, ImportErrorMessages.toUserMessage(e, entityClass)));
                    result.setFailureCount(result.getFailureCount() + 1);
                }
                rowIndex++;
            }
        } catch (Exception e) {
            throw new RuntimeException("Import failed", e);
        }

        return result;
    }

    /**
     * Dry run of {@link #importFile}: maps and validates every row and checks unique columns
     * (against the database and within the file) without saving anything.
     */
    @Override
    @Transactional(readOnly = true)
    public <T> ImportPreviewResult previewFile(
            MultipartFile file,
            Class<T> entityClass,
            Consumer<T> validator
    ) {
        List<Map<String, String>> rows;
        try {
            FileParser parser = parserFactory.getParser(file.getOriginalFilename());
            rows = parser.parse(file.getInputStream());
        } catch (Exception e) {
            log.warn("Could not read import file {}", file.getOriginalFilename(), e);
            throw new BadRequestException("Could not read the file. Please check that it matches the template.");
        }

        List<Field> importFields = new ArrayList<>();
        for (Field field : entityClass.getDeclaredFields()) {
            if (field.isAnnotationPresent(ImportField.class)) {
                importFields.add(field);
            }
        }
        List<Field> uniqueFields = importFields.stream()
                .filter(field -> field.getAnnotation(Column.class) != null && field.getAnnotation(Column.class).unique())
                .toList();

        ImportPreviewResult result = new ImportPreviewResult();
        importFields.forEach(field -> result.getColumns().add(labelOf(field)));

        // unique value -> first row it appeared in, per unique field
        Map<Field, Map<String, Integer>> seenUniqueValues = new HashMap<>();
        // values of valid earlier rows, per entity field, so later rows may reference them (e.g. a parent department)
        Map<String, Set<String>> keysInFile = new HashMap<>();

        int rowNumber = 2;
        for (Map<String, String> row : rows) {
            List<String> errors = new ArrayList<>();
            T entity = null;
            try {
                entity = mapper.map(withoutInFileReferences(row, entityClass, importFields, keysInFile), entityClass);
                validator.accept(entity);
            } catch (Exception e) {
                entity = null;
                errors.add(ImportErrorMessages.toUserMessage(e, entityClass));
            }

            for (Field field : uniqueFields) {
                String label = labelOf(field);
                String value = trimToNull(row.get(label));
                if (value == null) continue;

                Integer firstRow = seenUniqueValues
                        .computeIfAbsent(field, ignored -> new HashMap<>())
                        .putIfAbsent(value, rowNumber);
                if (firstRow != null) {
                    errors.add(label + " '" + value + "' is duplicated in the file (row " + firstRow + ").");
                } else if (entity != null && existsInDatabase(entityClass, field, entity)) {
                    errors.add(label + " '" + value + "' already exists.");
                }
            }

            boolean valid = errors.isEmpty();
            if (valid) {
                for (Field field : importFields) {
                    String value = trimToNull(row.get(labelOf(field)));
                    if (value != null) {
                        keysInFile.computeIfAbsent(field.getName(), ignored -> new HashSet<>()).add(value);
                    }
                }
            }

            Map<String, String> values = new LinkedHashMap<>();
            for (String column : result.getColumns()) {
                String value = row.get(column);
                values.put(column, value == null ? "" : value);
            }
            result.getRows().add(new ImportPreviewResult.Row(rowNumber, values, valid, errors));
            if (valid) {
                result.setValidCount(result.getValidCount() + 1);
            } else {
                result.setInvalidCount(result.getInvalidCount() + 1);
            }
            rowNumber++;
        }

        result.setTotalRows(rows.size());
        return result;
    }

    /**
     * A row may point to a record defined earlier in the same file (e.g. a parent department).
     * That record is not in the database during a preview, so the lookup column is skipped instead of failing.
     */
    private Map<String, String> withoutInFileReferences(
            Map<String, String> row,
            Class<?> entityClass,
            List<Field> importFields,
            Map<String, Set<String>> keysInFile
    ) {
        Map<String, String> copy = null;
        for (Field field : importFields) {
            ImportField meta = field.getAnnotation(ImportField.class);
            if (meta.lookupEntity() != entityClass || !meta.relationPath().isBlank()) continue;

            String value = trimToNull(row.get(meta.name()));
            if (value != null && keysInFile.getOrDefault(meta.lookupField(), Set.of()).contains(value)) {
                if (copy == null) copy = new HashMap<>(row);
                copy.remove(meta.name());
            }
        }
        return copy == null ? row : copy;
    }

    private boolean existsInDatabase(Class<?> entityClass, Field field, Object entity) {
        if (entityManager == null) return false;
        try {
            field.setAccessible(true);
            Object value = field.get(entity);
            if (value == null) return false;

            String entityName = entityManager.getMetamodel().entity(entityClass).getName();
            Long count = entityManager
                    .createQuery("select count(e) from " + entityName + " e where e." + field.getName() + " = :value", Long.class)
                    .setParameter("value", value)
                    .getSingleResult();
            return count != null && count > 0;
        } catch (Exception e) {
            log.debug("Could not check unique value of {}.{}", entityClass.getSimpleName(), field.getName(), e);
            return false;
        }
    }

    private static String labelOf(Field field) {
        return field.getAnnotation(ImportField.class).name();
    }

    private static String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private void prepareEntity(Object entity) {
        if (entity instanceof User user) {
            user.setPasswordHash(passwordEncoder.encode(UUID.randomUUID().toString()));
            user.setIsActive(false);
            user.setStatus(UserStatus.INVITED);
        }
    }

    private void postProcess(Object saved) {
        if (saved instanceof User user && eventPublisher != null) {
            eventPublisher.publishEvent(new UserAccountCreatedEvent(
                    user.getId(),
                    user.getEmail(),
                    user.getFullName()
            ));
        }
    }

    private void applyHash(Object entity) throws IllegalAccessException {
        for (Field field : entity.getClass().getDeclaredFields()) {
            ImportHash ann = field.getAnnotation(ImportHash.class);
            if (ann == null) continue;
            field.setAccessible(true);
            Object val = field.get(entity);
            if (val instanceof String raw && !isHashed(raw)) {
                field.set(entity, passwordEncoder.encode(raw));
            }
        }
    }

    private boolean isHashed(String value) {
        return value.startsWith("$2");
    }
}