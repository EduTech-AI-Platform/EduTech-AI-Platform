package fa.training.assessmentservice.support;

import fa.training.assessmentservice.helper.InvitationTokens;
import org.springframework.jdbc.core.JdbcTemplate;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static fa.training.assessmentservice.support.FixedClockConfig.START;

public final class GuestFixtures {
    private final JdbcTemplate jdbc;

    public GuestFixtures(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public UUID invite(UUID assessmentId) {
        UUID participantId = UUID.randomUUID();
        invite(participantId, assessmentId);
        return participantId;
    }

    public void invite(UUID participantId, UUID assessmentId) {
        UUID group = openGroup(assessmentId);
        Instant endsAt = START.plus(Duration.ofDays(30));
        jdbc.update("""
                        insert into candidate_group_members (id, is_active, created_at, updated_at, group_id, email,
                            full_name, invitation_status, invitation_token_hash, invited_at, invitation_expires_at,
                            invitation_count)
                        values (?, true, now(), now(), ?, ?, ?, 'INVITED', ?, now(), ?, 1)
                        on conflict (id) do nothing
                        """,
                participantId, group, participantId + "@example.com", "Guest " + participantId,
                InvitationTokens.hash(participantId.toString()), Timestamp.from(endsAt));
    }

    private UUID openGroup(UUID assessmentId) {
        String name = "guest-fixture-" + assessmentId;
        List<UUID> existing = jdbc.query("select id from candidate_groups where normalized_name = ?",
                (rs, row) -> rs.getObject("id", UUID.class), name);
        if (!existing.isEmpty()) {
            return existing.get(0);
        }
        UUID id = UUID.randomUUID();
        jdbc.update("""
                        insert into candidate_groups (id, is_active, created_at, updated_at, name, normalized_name,
                            assessment_id, starts_at, ends_at)
                        values (?, true, now(), now(), ?, ?, ?, ?, ?)
                        """,
                id, name, name, assessmentId, Timestamp.from(START.minus(Duration.ofHours(1))),
                Timestamp.from(START.plus(Duration.ofDays(30))));
        return id;
    }
}
