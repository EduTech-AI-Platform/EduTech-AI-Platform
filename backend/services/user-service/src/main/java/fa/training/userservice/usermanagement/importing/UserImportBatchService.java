package fa.training.userservice.usermanagement.importing;

import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.usermanagement.account.TemporaryPasswordService;
import fa.training.userservice.exception.ResourceNotFoundException;
import fa.training.userservice.usermanagement.audit.Audit;
import fa.training.userservice.usermanagement.audit.AuditRepository;
import fa.training.userservice.usermanagement.notification.InvitationEmailStatus;
import fa.training.userservice.usermanagement.department.Department;
import fa.training.userservice.usermanagement.department.DepartmentRepository;
import fa.training.userservice.usermanagement.rbac.assignment.ScopeType;
import fa.training.userservice.usermanagement.rbac.authorization.PermissionAuthorizationService;

import fa.training.userservice.usermanagement.rbac.role.Role;
import fa.training.userservice.usermanagement.rbac.role.RoleRepository;
import fa.training.userservice.usermanagement.rbac.user.Gender;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import fa.training.userservice.usermanagement.rbac.user.UserStatus;
import fa.training.userservice.usermanagement.rbac.user.UserSubtypeSynchronizer;
import fa.training.userservice.usermanagement.rbac.user.UserType;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.util.CellRangeAddressList;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class UserImportBatchService {
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
    private static final String USERS_SHEET = "Users";
    /** Hidden template sheet that feeds the Department Codes dropdown; ignored when parsing. */
    private static final String LISTS_SHEET = "Lists";
    private static final String USER_TYPE = "User Type";
    private static final String DEPARTMENT_CODES = "Department Codes";
    /** Used for blank User Type cells and for rows previewed before the column existed. */
    private static final UserType DEFAULT_USER_TYPE = UserType.TRAINEE;
    private static final List<String> HEADERS = List.of(
            "User Code", "Email", "First Name", "Last Name", "Roles", USER_TYPE, "Phone",
            "Date of Birth", "Gender", "Address", DEPARTMENT_CODES);
    private static final Set<String> REQUIRED_HEADERS = Set.of("Email", "First Name", "Last Name", "Roles", USER_TYPE, "Date of Birth");

    UserImportBatchRepository batchRepository;
    UserImportProperties importProperties;
    UserImportRowRepository rowRepository;
    UserRepository userRepository;
    RoleRepository roleRepository;
    DepartmentRepository departmentRepository;
    AuditRepository auditRepository;
    PermissionAuthorizationService authorizationService;
    TemporaryPasswordService temporaryPasswords;
    UserSubtypeSynchronizer subtypeSynchronizer;
    ObjectMapper objectMapper;
    PlatformTransactionManager transactionManager;

    @Transactional
    public UserImportBatchDTO preview(MultipartFile file) {
        return preview(file, null);
    }

    @Transactional
    public UserImportBatchDTO preview(MultipartFile file, Long departmentId) {
        requireImportAccess();
        Department targetDepartment = departmentId == null ? null : departmentRepository.findById(departmentId)
                .filter(department -> Boolean.TRUE.equals(department.getIsActive()))
                .orElseThrow(() -> new BadRequestException("Choose an existing active department for this import"));
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Choose an Excel workbook to preview");
        }

        if (file.getSize() > importProperties.maxFileBytes()) {
            throw new BadRequestException("The Excel file must be "
                    + String.format(Locale.ROOT, "%.1f MB or smaller", importProperties.maxFileBytes() / 1024d / 1024d));
        }
        if (file.getOriginalFilename() == null || !file.getOriginalFilename().toLowerCase(Locale.ROOT).endsWith(".xlsx")) {
            throw new BadRequestException("Upload an .xlsx workbook");
        }

        List<ParsedRow> parsedRows = parseWorkbook(file);
        if (parsedRows.isEmpty()) {
            throw new BadRequestException("The Users sheet has no user rows");
        }
        if (parsedRows.size() > importProperties.maxRows()) {
            throw new BadRequestException("The Users sheet may contain at most " + importProperties.maxRows() + " data rows");
        }
        if (targetDepartment != null) {
            parsedRows = applyTargetDepartment(parsedRows, targetDepartment);
        }
        validateRows(parsedRows);

        String actor = currentActor();
        UserImportBatch batch = batchRepository.save(UserImportBatch.builder()
                .originalFilename(safeFilename(file.getOriginalFilename()))
                .actor(actor)
                .status(UserImportBatchStatus.PREVIEWED)
                .totalRows(parsedRows.size())
                .validRows((int) parsedRows.stream().filter(row -> row.errors.isEmpty()).count())
                .invalidRows((int) parsedRows.stream().filter(row -> !row.errors.isEmpty()).count())
                .build());

        for (ParsedRow parsed : parsedRows) {
            rowRepository.save(UserImportRow.builder()
                    .batch(batch)
                    .rowNumber(parsed.rowNumber)
                    .email(blankToNull(parsed.data.email()))
                    .rawData(writeJson(parsed.data))
                    .errorDetails(writeJson(parsed.errors))
                    .status(parsed.errors.isEmpty() ? UserImportRowStatus.VALID : UserImportRowStatus.INVALID)
                    .build());
        }
        writeAudit(actor, "USER_IMPORT_PREVIEW", batch, "Previewed " + batch.getTotalRows() + " user rows");
        return toDto(batch, true);
    }

    @Transactional
    public UserImportBatchDTO confirm(Long batchId) {
        requireImportAccess();
        UserImportBatch batch = getBatch(batchId);
        if (batch.getStatus() == UserImportBatchStatus.PREVIEWED) {
            batch.setStatus(UserImportBatchStatus.QUEUED);
            batch.setConfirmedAt(LocalDateTime.now());
            batchRepository.save(batch);
            writeAudit(currentActor(), "USER_IMPORT_CONFIRM", batch,
                    "Confirmed user import batch with " + batch.getValidRows() + " valid rows");
        }
        // Repeating confirm is intentionally safe: queued/processing/completed batches stay unchanged.
        return toDto(batch, true);
    }

    @Transactional(readOnly = true)
    public UserImportBatchDTO getBatchDetails(Long batchId) {
        requireImportAccess();
        return toDto(getBatch(batchId), true);
    }

    @Transactional(readOnly = true)
    public List<UserImportBatchDTO> getRecentBatches() {
        requireImportAccess();
        return batchRepository.findTop50ByOrderByCreatedAtDesc().stream()
                .map(batch -> toDto(batch, false)).toList();
    }

    @Transactional(readOnly = true)
    public byte[] generateTemplate() {
        requireImportAccess();
        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet(USERS_SHEET);
            Row header = sheet.createRow(0);
            for (int index = 0; index < HEADERS.size(); index++) {
                header.createCell(index).setCellValue(HEADERS.get(index));
                sheet.setColumnWidth(index, Math.min(40 * 256, Math.max(18 * 256, HEADERS.get(index).length() * 300)));
            }
            addUserTypeDropdown(sheet);
            addDepartmentDropdown(workbook, sheet, departmentRepository.findByIsActiveTrueOrderByCodeAsc());
            workbook.write(output);
            return output.toByteArray();
        } catch (IOException exception) {
            throw new IllegalStateException("Could not create the user import template", exception);
        }
    }

    /** Strict list: Excel refuses any value other than the three user types. */
    private void addUserTypeDropdown(Sheet sheet) {
        DataValidationHelper helper = sheet.getDataValidationHelper();
        String[] types = Arrays.stream(UserType.values()).map(Enum::name).toArray(String[]::new);
        DataValidation rule = helper.createValidation(helper.createExplicitListConstraint(types), templateColumn(USER_TYPE));
        rule.setErrorStyle(DataValidation.ErrorStyle.STOP);
        rule.setShowErrorBox(true);
        rule.createErrorBox(USER_TYPE, "Choose STAFF, TRAINEE, or INSTRUCTOR. Leave blank for " + DEFAULT_USER_TYPE.name() + ".");
        sheet.addValidationData(withDropDownArrow(rule));
    }

    /**
     * Suggestion list of active department codes, read from the hidden Lists sheet.
     * It only warns on other values, so several codes can still be typed as "HR;IT".
     */
    private void addDepartmentDropdown(Workbook workbook, Sheet sheet, List<Department> departments) {
        Sheet lists = workbook.createSheet(LISTS_SHEET);
        Row header = lists.createRow(0);
        header.createCell(0).setCellValue("Department Code");
        header.createCell(1).setCellValue("Department Name");
        for (int index = 0; index < departments.size(); index++) {
            Row row = lists.createRow(index + 1);
            row.createCell(0).setCellValue(departments.get(index).getCode());
            row.createCell(1).setCellValue(Objects.toString(departments.get(index).getName(), ""));
        }
        workbook.setSheetHidden(workbook.getSheetIndex(lists), true);
        if (departments.isEmpty()) return;

        DataValidationHelper helper = sheet.getDataValidationHelper();
        String source = LISTS_SHEET + "!$A$2:$A$" + (departments.size() + 1);
        DataValidation rule = helper.createValidation(helper.createFormulaListConstraint(source), templateColumn(DEPARTMENT_CODES));
        rule.setErrorStyle(DataValidation.ErrorStyle.WARNING);
        rule.setShowErrorBox(true);
        rule.createErrorBox(DEPARTMENT_CODES, "This code is not in the active department list. "
                + "To assign several departments, separate codes with semicolons, e.g. HR;IT.");
        sheet.addValidationData(withDropDownArrow(rule));
    }

    private CellRangeAddressList templateColumn(String header) {
        int column = HEADERS.indexOf(header);
        return new CellRangeAddressList(1, importProperties.maxRows(), column, column);
    }

    /** In XSSF this flag is inverted: "suppress = true" is what keeps Excel's in-cell dropdown arrow visible. */
    private DataValidation withDropDownArrow(DataValidation rule) {
        rule.setSuppressDropDownArrow(true);
        return rule;
    }

    @Transactional(readOnly = true)
    public byte[] generateErrorReport(Long batchId) {
        requireImportAccess();
        UserImportBatch batch = getBatch(batchId);
        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Errors");
            Row header = sheet.createRow(0);
            List<String> columns = List.of("Excel Row", "Email", "Field", "Problem");
            for (int index = 0; index < columns.size(); index++) header.createCell(index).setCellValue(columns.get(index));
            int index = 1;
            for (UserImportRow row : rowRepository.findByBatchIdOrderByRowNumberAsc(batchId)) {
                if (row.getStatus() != UserImportRowStatus.INVALID && row.getStatus() != UserImportRowStatus.FAILED) continue;
                List<UserImportError> errors = parseErrors(row.getErrorDetails());
                for (UserImportError error : errors) {
                    Row reportRow = sheet.createRow(index++);
                    reportRow.createCell(0).setCellValue(row.getRowNumber());
                    reportRow.createCell(1).setCellValue(Objects.toString(row.getEmail(), ""));
                    reportRow.createCell(2).setCellValue(error.field());
                    reportRow.createCell(3).setCellValue(error.message());
                }
            }
            for (int column = 0; column < columns.size(); column++) sheet.autoSizeColumn(column);
            workbook.write(output);
            return output.toByteArray();
        } catch (IOException exception) {
            throw new IllegalStateException("Could not create the import error report for batch " + batch.getId(), exception);
        }
    }

    @Transactional
    public Long claimNextQueuedBatch() {
        List<UserImportBatch> candidates = batchRepository.findByStatusOrderByCreatedAtAsc(
                UserImportBatchStatus.QUEUED, PageRequest.of(0, 1));
        if (candidates.isEmpty()) return null;
        UserImportBatch batch = candidates.get(0);
        batch.setStatus(UserImportBatchStatus.PROCESSING);
        batch.setStartedAt(LocalDateTime.now());
        batchRepository.save(batch);
        return batch.getId();
    }

    public void processBatch(Long batchId) {
        TransactionTemplate rowTransaction = new TransactionTemplate(transactionManager);
        rowTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        List<Long> rowIds = rowRepository.findByBatchIdAndStatusOrderByRowNumberAsc(batchId, UserImportRowStatus.VALID)
                .stream().map(UserImportRow::getId).toList();
        for (Long rowId : rowIds) {
            try {
                rowTransaction.executeWithoutResult(status -> importRow(rowId));
            } catch (Exception exception) {
                rowTransaction.executeWithoutResult(status -> markRowFailed(rowId, exception));
            }
        }
        rowTransaction.executeWithoutResult(status -> finishBatch(batchId));
    }

    @Transactional
    public void requeueStaleBatches() {
        // A row and its user are committed together, so restarting a stale batch only retries unprocessed rows.
        LocalDateTime staleBefore = LocalDateTime.now().minusMinutes(10);
        for (UserImportBatch batch : batchRepository.findByStatusAndStartedAtBefore(
                UserImportBatchStatus.PROCESSING, staleBefore)) {
            batch.setStatus(UserImportBatchStatus.QUEUED);
            batchRepository.save(batch);
        }
    }

    private void importRow(Long rowId) {
        UserImportRow row = rowRepository.findById(rowId)
                .orElseThrow(() -> new ResourceNotFoundException("Import row not found"));
        if (row.getStatus() != UserImportRowStatus.VALID) return;
        UserImportData data = readData(row.getRawData());
        if (userRepository.findByEmailIgnoreCase(data.email()).isPresent()) {
            throw new IllegalStateException("Email is already in use");
        }
        if (data.userCode() != null && userRepository.findByUserCodeIgnoreCase(data.userCode()).isPresent()) {
            throw new IllegalStateException("User code is already in use");
        }
        List<Role> roles = data.roles().stream().map(name -> roleRepository.findByNameIgnoreCase(name)
                .filter(role -> Boolean.TRUE.equals(role.getIsActive()))
                .orElseThrow(() -> new IllegalStateException("Role is no longer available: " + name))).toList();
        List<Department> departments = data.departmentCodes().stream()
                .map(code -> departmentRepository.findByCodeIgnoreCase(code)
                        .filter(department -> Boolean.TRUE.equals(department.getIsActive()))
                        .orElseThrow(() -> new IllegalStateException("Department is no longer available: " + code)))
                .toList();

        UserType userType = userTypeOf(data);
        User user = User.builder()
                .userType(userType)
                .userTypes(new HashSet<>(Set.of(userType)))
                .userCode(data.userCode())
                .email(data.email())
                .firstName(data.firstName())
                .lastName(data.lastName())
                .phone(data.phone())
                .dateOfBirth(data.dateOfBirth() == null ? null : LocalDate.parse(data.dateOfBirth()))
                .gender(data.gender() == null ? null : Gender.valueOf(data.gender()))
                .address(data.address())
                .isActive(false)
                .status(UserStatus.INVITED)
                .invitationEmailStatus(InvitationEmailStatus.NOT_SENT)
                .invitationEmailAttempts(0)
                .build();
        temporaryPasswords.initialize(user);
        user.assignDepartments(departments);
        roles.forEach(role -> user.assignRole(role, ScopeType.GLOBAL, null));

        userRepository.saveAndFlush(user);
        // Same subtype rows (staff / trainees / instructors) the create-user form writes.
        subtypeSynchronizer.sync(user.getId(), user.getUserTypes(), null);
        row.setUser(user);
        row.setStatus(UserImportRowStatus.IMPORTED);
        row.setInvitationEmailStatus(InvitationEmailStatus.NOT_SENT.name());
        rowRepository.save(row);
    }

    private void markRowFailed(Long rowId, Exception exception) {
        UserImportRow row = rowRepository.findById(rowId).orElse(null);
        if (row == null || row.getStatus() == UserImportRowStatus.IMPORTED) return;
        row.setStatus(UserImportRowStatus.FAILED);
        row.setErrorDetails(writeJson(List.of(new UserImportError("Import", cleanMessage(exception)))));
        rowRepository.save(row);
    }

    private void finishBatch(Long batchId) {
        UserImportBatch batch = batchRepository.findById(batchId)
                .orElseThrow(() -> new ResourceNotFoundException("Import batch not found"));
        long imported = rowRepository.countByBatchIdAndStatus(batchId, UserImportRowStatus.IMPORTED);
        long failed = rowRepository.countByBatchIdAndStatus(batchId, UserImportRowStatus.FAILED);
        batch.setImportedRows((int) imported);
        batch.setFailedRows((int) failed);
        batch.setProcessedRows((int) imported + (int) failed);
        batch.setStatus(UserImportBatchStatus.COMPLETED);
        batch.setCompletedAt(LocalDateTime.now());
        batchRepository.save(batch);
        writeAudit(batch.getActor(), "USER_IMPORT_COMPLETE", batch,
                "Completed import: " + imported + " users created, " + failed + " rows failed");
    }

    private List<ParsedRow> parseWorkbook(MultipartFile file) {
        try (InputStream input = file.getInputStream(); Workbook workbook = WorkbookFactory.create(input)) {
            Sheet sheet = usersSheet(workbook);
            if (sheet.getPhysicalNumberOfRows() > importProperties.maxRows() + 1) {
                throw new BadRequestException("The Users sheet may contain at most " + importProperties.maxRows() + " data rows");
            }
            Row header = sheet.getRow(0);
            if (header == null) throw new BadRequestException("The Users sheet is missing its header row");
            DataFormatter formatter = new DataFormatter(Locale.ROOT);
            FormulaEvaluator evaluator = workbook.getCreationHelper().createFormulaEvaluator();
            Map<String, Integer> columns = new LinkedHashMap<>();
            Map<Integer, String> labelsByColumn = new HashMap<>();
            for (Cell cell : header) {
                String label = formatter.formatCellValue(cell, evaluator).trim();
                if (label.isBlank()) continue;
                if (columns.putIfAbsent(label.toLowerCase(Locale.ROOT), cell.getColumnIndex()) != null) {
                    throw new BadRequestException("The Users sheet contains a duplicate column: " + label);
                }
                labelsByColumn.put(cell.getColumnIndex(), label);
                boolean knownStaticHeader = HEADERS.stream().anyMatch(expected -> expected.equalsIgnoreCase(label));
                if (!knownStaticHeader) {
                    throw new BadRequestException("Unknown Users sheet column: " + label);
                }
            }
            List<String> missing = REQUIRED_HEADERS.stream()
                    .filter(required -> !columns.containsKey(required.toLowerCase(Locale.ROOT))).toList();
            if (!missing.isEmpty()) throw new BadRequestException("Missing required columns: " + String.join(", ", missing));

            List<ParsedRow> result = new ArrayList<>();
            for (Row row : sheet) {
                int rowIndex = row.getRowNum();
                if (rowIndex == 0 || isBlank(row, formatter, evaluator)) continue;
                Map<String, String> values = new HashMap<>();
                List<UserImportError> typeErrors = new ArrayList<>();
                for (Map.Entry<String, Integer> columnEntry : columns.entrySet()) {
                    String originalHeader = labelsByColumn.get(columnEntry.getValue());
                    Integer column = columnEntry.getValue();
                    Cell cell = column == null ? null : row.getCell(column);
                    values.put(originalHeader, cell == null ? "" : cellValue(cell, originalHeader, formatter, evaluator));
                    if (column != null && cell != null && !cell.toString().isBlank()
                            && !"Date of Birth".equalsIgnoreCase(originalHeader) && !isTextCell(cell, evaluator)) {
                        typeErrors.add(new UserImportError(originalHeader, "This value must be stored as text in Excel"));
                    }

                }
                UserImportData data = toData(values);
                result.add(new ParsedRow(rowIndex + 1, data, typeErrors));
                if (result.size() > importProperties.maxRows()) break;
            }
            return result;
        } catch (BadRequestException exception) {
            throw exception;
        } catch (Exception exception) {
            throw new BadRequestException("The uploaded workbook could not be read as a valid .xlsx file");
        }
    }


    /** The Users sheet; the template's Lists sheet is allowed alongside it, any other sheet is rejected. */
    private Sheet usersSheet(Workbook workbook) {
        Sheet users = null;
        for (int index = 0; index < workbook.getNumberOfSheets(); index++) {
            String name = workbook.getSheetName(index).trim();
            if (USERS_SHEET.equalsIgnoreCase(name)) users = workbook.getSheetAt(index);
            else if (!LISTS_SHEET.equalsIgnoreCase(name)) {
                throw new BadRequestException("The workbook may only contain the Users sheet and the template's Lists sheet");
            }
        }
        if (users == null) throw new BadRequestException("The workbook must contain a sheet named Users");
        return users;
    }

    private String cellValue(Cell cell, String header, DataFormatter formatter, FormulaEvaluator evaluator) {
        if (cell == null) return "";
        if ("Date of Birth".equals(header)
                && (cell.getCellType() == CellType.NUMERIC || cell.getCellType() == CellType.FORMULA)
                && DateUtil.isCellDateFormatted(cell)) {
            return cell.getLocalDateTimeCellValue().toLocalDate().toString();
        }
        return formatter.formatCellValue(cell, evaluator).trim();
    }

    private boolean isTextCell(Cell cell, FormulaEvaluator evaluator) {
        if (cell.getCellType() == CellType.STRING) return true;
        if (cell.getCellType() != CellType.FORMULA) return false;
        CellValue evaluated = evaluator.evaluate(cell);
        return evaluated != null && evaluated.getCellType() == CellType.STRING;
    }

    private boolean isBlank(Row row, DataFormatter formatter, FormulaEvaluator evaluator) {
        for (Cell cell : row) if (!formatter.formatCellValue(cell, evaluator).isBlank()) return false;
        return true;
    }

    private UserImportData toData(Map<String, String> values) {
        return new UserImportData(blankToNull(values.get("User Code")), blankToNull(values.get("Email")),
                blankToNull(values.get("First Name")), blankToNull(values.get("Last Name")),
                blankToNull(values.get("Phone")), blankToNull(values.get("Date of Birth")),
                normalizeGender(values.get("Gender")), blankToNull(values.get("Address")),
                split(values.get("Roles")), split(values.get(DEPARTMENT_CODES)), normalizeUserType(values.get(USER_TYPE)));
    }

    private List<ParsedRow> applyTargetDepartment(List<ParsedRow> rows, Department department) {
        return rows.stream().map(row -> {
            if (row.data.departmentCodes().stream().anyMatch(code -> !department.getCode().equalsIgnoreCase(code))) {
                add(row, "Department Codes", "Department Codes must be blank or match the selected department: " + department.getCode());
                return row;
            }
            return new ParsedRow(row.rowNumber, row.data.withDepartmentCodes(List.of(department.getCode())), row.errors);
        }).toList();
    }

    private void validateRows(List<ParsedRow> rows) {
        Set<String> seenEmails = new HashSet<>();
        Set<String> seenCodes = new HashSet<>();
        for (ParsedRow row : rows) {
            UserImportData data = row.data;
            String email = blankToNull(data.email());
            String userCode = blankToNull(data.userCode());
            require(row, "Email", email, "Email is required");
            require(row, "First Name", data.firstName(), "First name is required");
            require(row, "Last Name", data.lastName(), "Last name is required");
            if (email != null) {
                if (email.length() > 254 || !EMAIL_PATTERN.matcher(email).matches()) add(row, "Email", "Enter a valid email address");
                String normalized = email.toLowerCase(Locale.ROOT);
                if (!seenEmails.add(normalized)) add(row, "Email", "Email is duplicated in this file");
                if (userRepository.findByEmailIgnoreCase(email).isPresent()) add(row, "Email", "Email already exists");
            }
            if (userCode != null) {
                if (userCode.length() > 50) add(row, "User Code", "User code cannot exceed 50 characters");
                if (!seenCodes.add(userCode.toLowerCase(Locale.ROOT))) add(row, "User Code", "User code is duplicated in this file");
                if (userRepository.findByUserCodeIgnoreCase(userCode).isPresent()) add(row, "User Code", "User code already exists");
            }
            length(row, "First Name", data.firstName(), 100);
            length(row, "Last Name", data.lastName(), 100);
            length(row, "Phone", data.phone(), 20);
            length(row, "Address", data.address(), 500);
            require(row, "Date of Birth", data.dateOfBirth(), "Date of birth is required for the initial password");
            if (data.dateOfBirth() != null) {
                try {
                    LocalDate birthDate = LocalDate.parse(data.dateOfBirth());
                    if (!birthDate.isBefore(LocalDate.now())) add(row, "Date of Birth", "Date of birth must be in the past");
                    else if (data.firstName() != null) temporaryPasswords.generate(data.firstName(), birthDate);
                } catch (DateTimeParseException exception) {
                    add(row, "Date of Birth", "Use an Excel date or ISO date yyyy-MM-dd");
                } catch (BadRequestException exception) {
                    add(row, "First Name", exception.getMessage());
                }
            }
            if (data.gender() != null) {
                try { Gender.valueOf(data.gender().trim().toUpperCase(Locale.ROOT)); }
                catch (IllegalArgumentException exception) { add(row, "Gender", "Use MALE, FEMALE, or OTHER"); }
            }
            if (data.userType().contains(";") || data.userType().contains(",")) {
                add(row, USER_TYPE, "Only one user type is allowed per row");
            } else if (Arrays.stream(UserType.values()).noneMatch(type -> type.name().equals(data.userType()))) {
                add(row, USER_TYPE, "Use STAFF, TRAINEE, or INSTRUCTOR");
            }
            if (data.roles().isEmpty()) add(row, "Roles", "At least one global role is required");
            List<Role> resolvedRoles = new ArrayList<>();
            for (String roleName : data.roles()) {
                Optional<Role> role = roleRepository.findByNameIgnoreCase(roleName);
                if (role.isEmpty()) add(row, "Roles", "Role does not exist: " + roleName);
                else if (!Boolean.TRUE.equals(role.get().getIsActive())) add(row, "Roles", "Role is inactive: " + roleName);
                else resolvedRoles.add(role.get());
            }
            for (String code : data.departmentCodes()) {
                Optional<Department> department = departmentRepository.findByCodeIgnoreCase(code);
                if (department.isEmpty()) add(row, "Department Codes", "Department code does not exist: " + code);
                else if (!Boolean.TRUE.equals(department.get().getIsActive())) add(row, "Department Codes", "Department is inactive: " + code);
            }
        }

    }


    private void require(ParsedRow row, String field, String value, String message) {
        if (value == null || value.isBlank()) add(row, field, message);
    }

    private void length(ParsedRow row, String field, String value, int max) {
        if (value != null && value.length() > max) add(row, field, field + " cannot exceed " + max + " characters");
    }

    private void add(ParsedRow row, String field, String message) {
        row.errors.add(new UserImportError(field, message));
    }

    private List<String> split(String value) {
        if (value == null || value.isBlank()) return List.of();
        return Arrays.stream(value.split("[;,]"))
                .map(String::trim).filter(item -> !item.isBlank()).distinct().toList();
    }

    /** Blank becomes the default type; anything else is upper-cased and checked in validateRows. */
    private String normalizeUserType(String value) {
        String clean = blankToNull(value);
        return clean == null ? DEFAULT_USER_TYPE.name() : clean.toUpperCase(Locale.ROOT);
    }

    /**
     * The row's type as entered (invalid values included, so the preview shows what is wrong).
     * Rows stored before the User Type column existed have no value and use the default type.
     */
    private String displayUserType(UserImportData data) {
        return data.userType() == null ? DEFAULT_USER_TYPE.name() : data.userType();
    }

    /** Only called for validated rows, so the value is always a known type. */
    private UserType userTypeOf(UserImportData data) {
        return UserType.valueOf(displayUserType(data));
    }

    private String normalizeGender(String value) {
        String clean = blankToNull(value);
        return clean == null ? null : clean.toUpperCase(Locale.ROOT);
    }

    private String blankToNull(String value) {
        if (value == null || value.isBlank()) return null;
        return value.trim();
    }

    private UserImportBatch getBatch(Long id) {
        return batchRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("User import batch not found: " + id));
    }

    private UserImportBatchDTO toDto(UserImportBatch batch, boolean includeRows) {
        List<UserImportRowDTO> rows = includeRows ? rowRepository.findByBatchIdOrderByRowNumberAsc(batch.getId()).stream()
                .map(row -> {
                    UserImportData data = readData(row.getRawData());
                    return new UserImportRowDTO(row.getId(), row.getRowNumber(), row.getEmail(), row.getStatus(),
                            parseErrors(row.getErrorDetails()), row.getUser() == null ? null : row.getUser().getId(),
                            row.getInvitationEmailStatus(), data.departmentCodes(), displayUserType(data));
                }).toList() : List.of();
        return new UserImportBatchDTO(batch.getId(), batch.getOriginalFilename(), batch.getActor(), batch.getStatus(),
                batch.getTotalRows(), batch.getValidRows(), batch.getInvalidRows(), batch.getProcessedRows(),
                batch.getImportedRows(), batch.getFailedRows(), batch.getCreatedAt(), batch.getConfirmedAt(),
                batch.getStartedAt(), batch.getCompletedAt(), rows);
    }

    private List<UserImportError> parseErrors(String json) {
        if (json == null || json.isBlank()) return List.of();
        try { return objectMapper.readValue(json, new TypeReference<>() { }); }
        catch (JsonProcessingException exception) { return List.of(new UserImportError("Import", "Could not read row errors")); }
    }

    private UserImportData readData(String json) {
        try { return objectMapper.readValue(json, UserImportData.class); }
        catch (JsonProcessingException exception) { throw new IllegalStateException("Could not read the validated row data", exception); }
    }

    private String writeJson(Object value) {
        try { return objectMapper.writeValueAsString(value); }
        catch (JsonProcessingException exception) { throw new IllegalStateException("Could not store import row data", exception); }
    }

    private String currentActor() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication == null ? "system" : authentication.getName();
    }

    private void requireImportAccess() {
        authorizationService.assertPermission("USER_IMPORT");
        authorizationService.assertGlobalScope("USER_ASSIGN_ROLE");
    }

    private void writeAudit(String actor, String action, UserImportBatch batch, String description) {
        Audit audit = new Audit();
        audit.setActor(actor);
        audit.setAction(action);
        audit.setObject("UserImportBatch:" + batch.getId());
        audit.setResult("SUCCESS");
        audit.setDescription(description);
        auditRepository.save(audit);
    }

    private String safeFilename(String filename) {
        if (filename == null || filename.isBlank()) return "users.xlsx";
        String cleaned = filename.replaceAll("[\\r\\n\\\\/]", "_");
        return cleaned.substring(0, Math.min(255, cleaned.length()));
    }

    private String cleanMessage(Exception exception) {
        String message = exception.getMessage();
        if (message == null || message.isBlank()) return "The row could not be imported";
        String clean = message.replaceAll("[\\r\\n\\t]", " ").replaceAll("\\s+", " ").trim();
        return clean.substring(0, Math.min(500, clean.length()));
    }

    private static class ParsedRow {
        final int rowNumber;
        final UserImportData data;
        final List<UserImportError> errors;
        ParsedRow(int rowNumber, UserImportData data, List<UserImportError> errors) {
            this.rowNumber = rowNumber;
            this.data = data;
            this.errors = errors;
        }
    }
}
