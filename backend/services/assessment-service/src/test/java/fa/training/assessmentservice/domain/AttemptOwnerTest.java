package fa.training.assessmentservice.domain;

import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

class AttemptOwnerTest {

    @Test
    void aUserOwnerHasAUserKeyAndNoParticipant() {
        AttemptOwner owner = new AttemptOwner.User(42L);

        assertEquals("u:42", owner.key());
        assertEquals(42L, owner.userId());
        assertNull(owner.participantId());
    }

    @Test
    void aGuestOwnerHasAGuestKeyAndNoUser() {
        UUID participant = UUID.fromString("0b9f1c84-5a1e-4d3e-9a52-0d6e1f5f6a11");
        AttemptOwner owner = new AttemptOwner.Guest(participant);

        assertEquals("g:0b9f1c84-5a1e-4d3e-9a52-0d6e1f5f6a11", owner.key());
        assertEquals(participant, owner.participantId());
        assertNull(owner.userId());
    }

    @Test
    void keysOfTheTwoKindsNeverCollideAndFitTheColumn() {
        assertEquals(38, new AttemptOwner.Guest(UUID.randomUUID()).key().length());
        assertEquals(22, new AttemptOwner.User(Long.MIN_VALUE).key().length());
    }

    @Test
    void anOwnerNeedsAnId() {
        assertThrows(IllegalArgumentException.class, () -> new AttemptOwner.User(null));
        assertThrows(IllegalArgumentException.class, () -> new AttemptOwner.Guest(null));
    }
}
