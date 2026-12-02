package fa.training.userservice.usermanagement.rbac.user;

import jakarta.persistence.EntityManager;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Component;

import java.util.Set;

/**
 * Keeps the joined subtype tables (staff, trainees, instructors) in line with a user's types.
 * Shared by the create/edit user form and the Excel user import.
 */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class UserSubtypeSynchronizer {

    EntityManager entityManager;

    /** The single type stored in users.user_type when a user has several. */
    public static UserType primaryType(Set<UserType> types) {
        if (types == null || types.isEmpty()) return UserType.STAFF;
        if (types.contains(UserType.INSTRUCTOR)) return UserType.INSTRUCTOR;
        if (types.contains(UserType.TRAINEE)) return UserType.TRAINEE;
        return UserType.STAFF;
    }

    /**
     * Adds a subtype row for each type the user has and removes the others.
     * When {@code request} is given, its trainee/instructor profile fields are copied over non-null values.
     */
    public void sync(Long userId, Set<UserType> types, UserDTO request) {
        if (userId == null) return;
        Set<UserType> safeTypes = types != null ? types : Set.of(UserType.STAFF);

        // 1. Staff table
        if (safeTypes.contains(UserType.STAFF)) {
            entityManager.createNativeQuery("INSERT INTO staff (id) SELECT :id WHERE NOT EXISTS (SELECT 1 FROM staff WHERE id = :id)")
                    .setParameter("id", userId).executeUpdate();
        } else {
            entityManager.createNativeQuery("DELETE FROM staff WHERE id = :id")
                    .setParameter("id", userId).executeUpdate();
        }

        // 2. Trainees table
        if (safeTypes.contains(UserType.TRAINEE)) {
            entityManager.createNativeQuery("INSERT INTO trainees (id) SELECT :id WHERE NOT EXISTS (SELECT 1 FROM trainees WHERE id = :id)")
                    .setParameter("id", userId).executeUpdate();
            if (request != null) {
                entityManager.createNativeQuery("""
                    UPDATE trainees SET
                        current_class = COALESCE(:currentClass, current_class),
                        major = COALESCE(:major, major),
                        faculty = COALESCE(:faculty, faculty),
                        university = COALESCE(:university, university),
                        gpa = COALESCE(:gpa, gpa),
                        graduation_date = COALESCE(:graduationDate, graduation_date),
                        academic_status = COALESCE(:academicStatus, academic_status),
                        enrollment_date = COALESCE(:enrollmentDate, enrollment_date),
                        personal_email = COALESCE(:personalEmail, personal_email),
                        national_id = COALESCE(:nationalId, national_id),
                        gitlab_username = COALESCE(:gitlabUsername, gitlab_username)
                    WHERE id = :id
                    """)
                        .setParameter("id", userId)
                        .setParameter("currentClass", request.getCurrentClass())
                        .setParameter("major", request.getMajor())
                        .setParameter("faculty", request.getFaculty())
                        .setParameter("university", request.getUniversity())
                        .setParameter("gpa", request.getGpa())
                        .setParameter("graduationDate", request.getGraduationDate())
                        .setParameter("academicStatus", request.getAcademicStatus() != null ? request.getAcademicStatus().name() : null)
                        .setParameter("enrollmentDate", request.getEnrollmentDate())
                        .setParameter("personalEmail", request.getPersonalEmail())
                        .setParameter("nationalId", request.getNationalId())
                        .setParameter("gitlabUsername", request.getGitlabUsername())
                        .executeUpdate();
            }
        } else {
            entityManager.createNativeQuery("DELETE FROM trainees WHERE id = :id")
                    .setParameter("id", userId).executeUpdate();
        }

        // 3. Instructors table
        if (safeTypes.contains(UserType.INSTRUCTOR)) {
            entityManager.createNativeQuery("INSERT INTO instructors (id) SELECT :id WHERE NOT EXISTS (SELECT 1 FROM instructors WHERE id = :id)")
                    .setParameter("id", userId).executeUpdate();
            if (request != null) {
                entityManager.createNativeQuery("""
                    UPDATE instructors SET
                        specialization = COALESCE(:specialization, specialization),
                        degree = COALESCE(:degree, degree),
                        experience_years = COALESCE(:experienceYears, experience_years),
                        contract_type = COALESCE(:contractType, contract_type),
                        bio = COALESCE(:bio, bio)
                    WHERE id = :id
                    """)
                        .setParameter("id", userId)
                        .setParameter("specialization", request.getSpecialization())
                        .setParameter("degree", request.getDegree())
                        .setParameter("experienceYears", request.getExperienceYears())
                        .setParameter("contractType", request.getContractType())
                        .setParameter("bio", request.getBio())
                        .executeUpdate();
            }
        } else {
            entityManager.createNativeQuery("DELETE FROM instructors WHERE id = :id")
                    .setParameter("id", userId).executeUpdate();
        }

        entityManager.createNativeQuery("UPDATE users SET user_type = :type WHERE id = :id")
                .setParameter("type", primaryType(safeTypes).name()).setParameter("id", userId).executeUpdate();
    }
}
