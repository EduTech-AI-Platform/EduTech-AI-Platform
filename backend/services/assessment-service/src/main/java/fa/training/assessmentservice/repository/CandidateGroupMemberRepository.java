package fa.training.assessmentservice.repository;

import fa.training.assessmentservice.domain.CandidateGroupMember;
import fa.training.assessmentservice.enums.InvitationEmailStatus;
import jakarta.persistence.LockModeType;
import jakarta.persistence.QueryHint;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.QueryHints;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Repository
public interface CandidateGroupMemberRepository extends JpaRepository<CandidateGroupMember, UUID> {

    List<CandidateGroupMember> findByGroupIdOrderByFullNameAscEmailAsc(UUID groupId);

    Optional<CandidateGroupMember> findByIdAndGroupId(UUID id, UUID groupId);

    Optional<CandidateGroupMember> findByGroupIdAndEmail(UUID groupId, String email);

    List<CandidateGroupMember> findByGroupIdAndIdIn(UUID groupId, Collection<UUID> ids);

    long countByGroupId(UUID groupId);

    @Query("select m.email from CandidateGroupMember m where m.group.id = :groupId")
    Set<String> findEmailsByGroupId(@Param("groupId") UUID groupId);

    @Query("select m.group.id as groupId, count(m) as total from CandidateGroupMember m "
            + "where m.group.id in :groupIds group by m.group.id")
    List<GroupMemberCount> countByGroupIds(@Param("groupIds") Collection<UUID> groupIds);

    @Query("""
            select m.id from CandidateGroupMember m
            where m.invitationEmailStatus = :status and m.invitationEmailNextAt <= :now
            order by m.invitationEmailNextAt
            """)
    List<UUID> findDueEmailIds(@Param("status") InvitationEmailStatus status, @Param("now") Instant now,
                               Pageable page);

    @Query("""
            select m from CandidateGroupMember m
            join fetch m.group g
            join fetch g.assessment
            where m.invitationTokenHash = :hash
            """)
    Optional<CandidateGroupMember> findWithGroupByTokenHash(@Param("hash") String hash);

    @Query("""
            select m from CandidateGroupMember m
            join fetch m.group g
            join fetch g.assessment
            where m.id = :id
            """)
    Optional<CandidateGroupMember> findWithGroupById(@Param("id") UUID id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "-2"))
    @Query("select m from CandidateGroupMember m where m.id = :id")
    Optional<CandidateGroupMember> findLockedById(@Param("id") UUID id);
}
