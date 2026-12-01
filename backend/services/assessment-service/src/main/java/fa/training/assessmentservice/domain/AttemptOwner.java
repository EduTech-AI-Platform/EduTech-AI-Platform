package fa.training.assessmentservice.domain;

import java.util.UUID;

public sealed interface AttemptOwner {

    String key();

    default Long userId() {
        return this instanceof User(Long id) ? id : null;
    }

    default UUID participantId() {
        return this instanceof Guest(UUID participantId) ? participantId : null;
    }

    record User(Long id) implements AttemptOwner {

        public User {
            if (id == null) {
                throw new IllegalArgumentException("A user owner needs an id");
            }
        }

        @Override
        public String key() {
            return "u:" + id;
        }
    }

    record Guest(UUID participantId) implements AttemptOwner {

        public Guest {
            if (participantId == null) {
                throw new IllegalArgumentException("A guest owner needs a participant id");
            }
        }

        @Override
        public String key() {
            return "g:" + participantId;
        }
    }
}
