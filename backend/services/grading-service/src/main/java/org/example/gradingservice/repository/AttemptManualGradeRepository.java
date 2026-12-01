package org.example.gradingservice.repository;

import org.example.gradingservice.domain.AttemptManualGrade;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AttemptManualGradeRepository extends JpaRepository<AttemptManualGrade, UUID> {

    Optional<AttemptManualGrade> findTopByItem_IdOrderByVersionDesc(UUID itemId);

    @Query("""
            select m from AttemptManualGrade m
            where m.item.grade.id = :gradeId
              and m.version = (select max(x.version) from AttemptManualGrade x where x.item.id = m.item.id)
            """)
    List<AttemptManualGrade> findLatestByGradeId(@Param("gradeId") UUID gradeId);

    @Query("""
            select m.item.grade.id as gradeId, sum(m.score) as total, count(m) as graded
            from AttemptManualGrade m
            where m.item.grade.id in :gradeIds
              and m.version = (select max(x.version) from AttemptManualGrade x where x.item.id = m.item.id)
            group by m.item.grade.id
            """)
    List<ManualGradeTotals> totalsByGradeIds(@Param("gradeIds") Collection<UUID> gradeIds);
}
