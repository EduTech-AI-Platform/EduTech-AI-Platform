package fa.training.assessmentservice.security;

import org.jspecify.annotations.NullMarked;
import org.springframework.data.domain.AuditorAware;
import org.springframework.stereotype.Component;

import java.util.Optional;

@Component
public class ActorAuditorAware implements AuditorAware<Long> {

    @Override
    @NullMarked
    public Optional<Long> getCurrentAuditor() {
        return CurrentActor.current().map(CurrentActor::userId);
    }
}
