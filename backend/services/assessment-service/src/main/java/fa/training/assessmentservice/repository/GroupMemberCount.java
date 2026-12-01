package fa.training.assessmentservice.repository;

import java.util.UUID;

public interface GroupMemberCount {

    UUID getGroupId();

    long getTotal();
}
