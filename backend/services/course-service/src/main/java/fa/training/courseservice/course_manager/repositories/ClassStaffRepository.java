package fa.training.courseservice.course_manager.repositories;

import fa.training.courseservice.course_manager.entites.ClassStaff;
import fa.training.courseservice.course_manager.entites.StaffRole;
import fa.training.courseservice.course_manager.entites.TrainingClass;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface ClassStaffRepository extends JpaRepository<ClassStaff, Long> {

    @Query("select cs from ClassStaff cs join fetch cs.role "
            + "where cs.trainingClass.id in :classIds and cs.role.code in :roleCodes "
            + "and cs.isActive = true and cs.role.isActive = true order by cs.id")
    List<ClassStaff> findActiveStaffForClasses(@Param("classIds") Collection<Long> classIds,
                                             @Param("roleCodes") Collection<String> roleCodes);

    List<ClassStaff> findByTrainingClassIdAndIsActiveTrue(Long trainingClassId);

    List<ClassStaff> findByTrainingClassIdAndRoleAndIsActiveTrue(Long trainingClassId, StaffRole role);

    List<ClassStaff> findByTrainingClassIdAndRoleCodeAndIsActiveTrue(Long trainingClassId, String roleCode);

    List<ClassStaff> findByUserIdAndIsActiveTrue(Long userId);

    @Query("SELECT cs.trainingClass.id FROM ClassStaff cs " +
           "WHERE cs.userId = :userId " +
           "AND cs.isActive = true " +
           "AND cs.trainingClass.isActive = true " +
           "AND cs.role.isActive = true")
    List<Long> findClassIdsByUserId(@Param("userId") Long userId);

    @Query("SELECT cs.role.code FROM ClassStaff cs " +
           "WHERE cs.trainingClass.id = :classId AND cs.userId = :userId " +
           "AND cs.isActive = true " +
           "AND cs.trainingClass.isActive = true " +
           "AND cs.role.isActive = true")
    List<String> findRoleCodesByTrainingClassIdAndUserId(@Param("classId") Long classId, @Param("userId") Long userId);

    @Query("SELECT cs.trainingClass.id FROM ClassStaff cs " +
           "WHERE cs.userId = :userId " +
           "AND cs.role.code IN ('CLASS_ADMIN', 'MASTER_TRAINER') " +
           "AND cs.isActive = true " +
           "AND cs.trainingClass.isActive = true " +
           "AND cs.role.isActive = true")
    List<Long> findActivityAccessibleClassIds(@Param("userId") Long userId);

    @Query("""
            select distinct cs.trainingClass from ClassStaff cs
            where cs.userId = :userId and cs.isActive = true
              and cs.role.isActive = true and cs.trainingClass.isActive = true
            """)
    List<TrainingClass> findScheduleClassesByUserId(@Param("userId") Long userId);

    Optional<ClassStaff> findByTrainingClassIdAndUserIdAndRoleId(Long trainingClassId, Long userId, Long roleId);

    boolean existsByTrainingClassIdAndUserIdAndRoleIdAndIsActiveTrue(Long trainingClassId, Long userId, Long roleId);

    boolean existsByTrainingClassIdAndUserIdAndRoleId(Long trainingClassId, Long userId, Long roleId);
}
