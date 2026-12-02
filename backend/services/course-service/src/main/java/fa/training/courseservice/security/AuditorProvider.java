package fa.training.courseservice.security;

import org.springframework.data.domain.AuditorAware;
import org.springframework.stereotype.Component;

import java.util.Optional;

@Component("auditorProvider")
public class AuditorProvider implements AuditorAware<Long> {

    @Override
    public Optional<Long> getCurrentAuditor() {
        return CurrentActor.current()
                .map(CurrentActor::userId)
                .or(() -> Optional.of(0L));
    }
}
