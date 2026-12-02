package fa.training.userservice.usermanagement.rbac.user;

import fa.training.userservice.base.crud.domain.BaseEntity;
import fa.training.userservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.userservice.base.dataio.exporter.annotation.ExportField;
import fa.training.userservice.base.dataio.importer.annotation.ImportField;
import fa.training.userservice.base.dataio.importer.annotation.PostImport;
import fa.training.userservice.base.dataio.template.annotation.ImportEntity;
import fa.training.userservice.init.annotation.ResourceMenu;
import fa.training.userservice.init.annotation.ResourcePermission;
import fa.training.userservice.usermanagement.department.Department;
import fa.training.userservice.usermanagement.rbac.assignment.ScopeType;
import fa.training.userservice.usermanagement.rbac.assignment.UserRoleAssignment;
import fa.training.userservice.usermanagement.rbac.authorization.DepartmentScopedEntity;
import fa.training.userservice.usermanagement.rbac.role.Role;
import fa.training.userservice.usermanagement.rbac.skill.Skill;
import fa.training.userservice.usermanagement.rbac.level.Level;
import fa.training.userservice.usermanagement.notification.InvitationEmailStatus;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Entity
@Inheritance(strategy = InheritanceType.JOINED)
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "users")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("user")
@ExportEntity(fileName = "users", sheetName = "Users")
@ResourcePermission("USER")
@ResourceMenu(
        title = "Users",
        group = "RBAC Management",
        icon = "users",
        url = "/users",
        order = 3,
        permission = "USER_READ"
)
public class User extends BaseEntity implements DepartmentScopedEntity {

    @Enumerated(EnumType.STRING)
    @Column(name = "user_type", nullable = false, length = 20)
    @Builder.Default
    UserType userType = UserType.STAFF;

    @ElementCollection(targetClass = UserType.class, fetch = FetchType.EAGER)
    @CollectionTable(name = "user_types", joinColumns = @JoinColumn(name = "user_id"))
    @Enumerated(EnumType.STRING)
    @Column(name = "user_type", nullable = false, length = 20)
    @Builder.Default
    Set<UserType> userTypes = new HashSet<>(Set.of(UserType.STAFF));

    public boolean hasType(UserType type) {
        return userTypes != null && userTypes.contains(type);
    }

    public void addType(UserType type) {
        if (this.userTypes == null) {
            this.userTypes = new HashSet<>();
        }
        this.userTypes.add(type);
    }

    public void removeType(UserType type) {
        if (this.userTypes != null) {
            this.userTypes.remove(type);
        }
    }

    @Enumerated(EnumType.STRING)
    @Column(length = 20, nullable = false)
    @Builder.Default
    @ImportField(name = "Status")
    @ExportField(name = "Status")
    UserStatus status = UserStatus.INVITED;

    @Column(name = "account_setup_completed_at")
    java.time.Instant accountSetupCompletedAt;

    @Builder.Default
    @Column(nullable = false)
    @org.hibernate.annotations.ColumnDefault("false")
    boolean passwordChangeRequired = false;

    java.time.Instant temporaryPasswordExpiresAt;

    @Version
    @Column(nullable = false)
    long accountVersion;

    @Column(name = "failed_attempts", nullable = false)
    @Builder.Default
    int failedAttempts = 0;

    @Column(name = "lockout_until")
    LocalDateTime lockoutUntil;

    @Column(unique = true, length = 50)
    @ImportField(name = "User Code")
    @ExportField(name = "User Code")
    String userCode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "level_id")
    Level level;

    @Column(unique = true, nullable = false)
    @ImportField(name = "Email", required = true)
    @ExportField(name = "Email")
    String email;

    @Column(nullable = false)
    String passwordHash;

    @Column(nullable = false, length = 100)
    @ImportField(name = "First Name", required = true)
    @ExportField(name = "First Name")
    String firstName;

    @Column(nullable = false, length = 100)
    @ImportField(name = "Last Name", required = true)
    @ExportField(name = "Last Name")
    String lastName;

    @Column(length = 20)
    @ImportField(name = "Phone")
    @ExportField(name = "Phone")
    String phone;

    @Column
    @ImportField(name = "Date of Birth")
    @ExportField(name = "Date of Birth")
    LocalDate dateOfBirth;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    @ImportField(name = "Gender")
    @ExportField(name = "Gender")
    Gender gender;

    @Column(length = 500)
    @ImportField(name = "Address")
    @ExportField(name = "Address")
    String address;

    @Column(length = 500)
    String avatarUrl;

    @Column(nullable = false)
    @Builder.Default
    Boolean twoFactorEnabled = false;

    @Column(length = 64)
    String twoFactorSecret;

    @Enumerated(EnumType.STRING)
    @Column(name = "invitation_email_status", nullable = false, length = 20)
    @Builder.Default
    InvitationEmailStatus invitationEmailStatus = InvitationEmailStatus.NOT_SENT;

    @Column(name = "invitation_email_attempts", nullable = false)
    @Builder.Default
    int invitationEmailAttempts = 0;

    @Column(name = "invitation_email_last_error", length = 500)
    String invitationEmailLastError;

    LocalDateTime invitationEmailUpdatedAt;

    /**
     * Copies the common account state when a legacy profile is materialized as a
     * joined subtype. The identifier and subtype-specific state are preserved.
     */
    public void copyCommonFieldsFrom(User source) {
        if (source == null || source == this) {
            return;
        }
        this.isActive = source.isActive;
        this.status = source.status;
        this.userType = source.userType;
        this.userTypes = source.userTypes == null ? new HashSet<>(Set.of(UserType.STAFF)) : new HashSet<>(source.userTypes);
        this.failedAttempts = source.failedAttempts;
        this.lockoutUntil = source.lockoutUntil;
        this.userCode = source.userCode;
        this.level = source.level;
        this.email = source.email;
        this.passwordHash = source.passwordHash;
        this.firstName = source.firstName;
        this.lastName = source.lastName;
        this.phone = source.phone;
        this.dateOfBirth = source.dateOfBirth;
        this.gender = source.gender;
        this.address = source.address;
        this.avatarUrl = source.avatarUrl;
        this.twoFactorEnabled = source.twoFactorEnabled;
        this.twoFactorSecret = source.twoFactorSecret;
        this.invitationEmailStatus = source.invitationEmailStatus;
        this.invitationEmailAttempts = source.invitationEmailAttempts;
        this.invitationEmailLastError = source.invitationEmailLastError;
        this.invitationEmailUpdatedAt = source.invitationEmailUpdatedAt;
        this.department = source.department;
        this.departments = source.departments == null ? new HashSet<>() : new HashSet<>(source.departments);
        this.roleAssignments = source.roleAssignments == null ? new HashSet<>() : new HashSet<>(source.roleAssignments);
        this.importedRoles = source.importedRoles == null ? new HashSet<>() : new HashSet<>(source.importedRoles);
    }



    /** Primary department of the user. Always kept as part of {@link #departments}. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "department_id")
    Department department;

    /** Every department the user works in (a user may belong to several). */
    @Builder.Default
    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
            name = "user_departments",
            joinColumns = @JoinColumn(name = "user_id"),
            inverseJoinColumns = @JoinColumn(name = "department_id")
    )
    Set<Department> departments = new HashSet<>();

    @Builder.Default
    @OneToMany(mappedBy = "user", cascade = CascadeType.ALL, orphanRemoval = true)
    Set<UserRoleAssignment> roleAssignments = new HashSet<>();

    @Transient
    @Builder.Default
    @ImportField(name = "Roles", lookupEntity = Role.class, lookupField = "name", separator = ",")
    @ExportField(name = "Roles", relation = true, path = "name")
    Set<Role> importedRoles = new HashSet<>();

    @Transient
    public Set<Role> getRoles() {
        if (roleAssignments == null) {
            return new HashSet<>();
        }
        return roleAssignments.stream()
                .filter(assignment -> assignment.getRole() != null)
                .map(UserRoleAssignment::getRole)
                .collect(Collectors.toCollection(HashSet::new));
    }

    public void setRoles(Set<Role> roles) {
        if (roleAssignments == null) {
            roleAssignments = new HashSet<>();
        }
        roleAssignments.clear();
        if (roles != null) {
            roles.forEach(this::addRole);
        }
    }

    public void addRole(Role role) {
        assignRole(role, ScopeType.GLOBAL, null);
    }

    public void assignRole(Role role, ScopeType scopeType, Department scopeDepartment) {
        if (roleAssignments == null) {
            roleAssignments = new HashSet<>();
        }
        boolean alreadyAssigned = roleAssignments.stream().anyMatch(existing ->
                existing.getRole() != null
                        && existing.getRole().getId() != null
                        && existing.getRole().getId().equals(role.getId())
                        && existing.getScopeType() == scopeType
                        && ((existing.getDepartment() == null && scopeDepartment == null)
                        || (existing.getDepartment() != null && scopeDepartment != null
                        && existing.getDepartment().getId().equals(scopeDepartment.getId()))));
        if (alreadyAssigned) {
            return;
        }

        UserRoleAssignment assignment = UserRoleAssignment.builder()
                .user(this)
                .role(role)
                .scopeType(scopeType)
                .department(scopeDepartment)
                .isActive(true)
                .build();
        roleAssignments.add(assignment);
    }

    public void clearRoleAssignments() {
        if (roleAssignments != null) {
            roleAssignments.clear();
        }
    }

    @PostImport
    public void mapImportedRoles() {
        if (importedRoles != null && !importedRoles.isEmpty()) {
            setRoles(importedRoles);
        }
    }

    @Override
    @Transient
    public Long getDepartmentId() {
        return department == null ? null : department.getId();
    }

    /** All departments of the user, primary department first. */
    @Transient
    public List<Department> getAllDepartments() {
        Map<Long, Department> result = new LinkedHashMap<>();
        if (department != null) {
            result.put(department.getId(), department);
        }
        if (departments != null) {
            departments.stream()
                    .filter(Objects::nonNull)
                    .sorted(Comparator.comparing(Department::getId, Comparator.nullsLast(Comparator.naturalOrder())))
                    .forEach(item -> result.putIfAbsent(item.getId(), item));
        }
        return new ArrayList<>(result.values());
    }

    @Override
    @Transient
    public Set<Long> getDepartmentIds() {
        return getAllDepartments().stream()
                .map(Department::getId)
                .filter(Objects::nonNull)
                .collect(Collectors.toCollection(LinkedHashSet::new));
    }

    /** Replaces the department memberships; the first element becomes the primary department. */
    public void assignDepartments(List<Department> newDepartments) {
        if (departments == null) {
            departments = new HashSet<>();
        }
        departments.clear();
        if (newDepartments == null || newDepartments.isEmpty()) {
            department = null;
            return;
        }
        departments.addAll(newDepartments);
        department = newDepartments.get(0);
    }

    @PrePersist
    void syncPrimaryDepartment() {
        if (departments == null) {
            departments = new HashSet<>();
        }
        if (department != null && departments.stream()
                .noneMatch(item -> Objects.equals(item.getId(), department.getId()))) {
            departments.add(department);
        }
    }

    public String getFullName() {
        return firstName + (lastName != null ? " " + lastName : "");
    }

    @Builder.Default
    @ManyToMany(fetch = FetchType.LAZY)
    @ExportField(name = "Skills", relation = true, path = "code")
    @ImportField(name = "Skills", lookupEntity = Skill.class, lookupField = "name", separator = ",")
    @JoinTable( name = "user_skills",
            joinColumns = @JoinColumn(name = "user_id"),
            inverseJoinColumns = @JoinColumn(name = "skill_id"))
    Set<Skill> skills = new HashSet<>();
}
