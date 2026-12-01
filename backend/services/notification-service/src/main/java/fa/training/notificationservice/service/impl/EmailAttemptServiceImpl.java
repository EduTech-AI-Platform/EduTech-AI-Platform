package fa.training.notificationservice.service.impl;

import fa.training.notificationservice.domain.EmailAttempt;
import fa.training.notificationservice.dto.EmailAttemptDTO;
import fa.training.notificationservice.dto.RegisterEmailAttemptCommand;
import fa.training.notificationservice.mapper.EmailAttemptMapper;
import fa.training.notificationservice.repository.EmailAttemptRepository;
import fa.training.notificationservice.service.EmailAttemptService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class EmailAttemptServiceImpl implements EmailAttemptService {
    private static final int MAX_ERROR_LENGTH = 1000;

    private final EmailAttemptRepository repository;
    private final EmailAttemptMapper mapper;

    @Override
    @Transactional
    public EmailAttemptDTO register(RegisterEmailAttemptCommand command) {
        EmailAttempt emailAttempt = repository.findByMessageId(command.messageId())
                .orElseGet(() -> repository.saveAndFlush(mapper.toEntity(command)));
        return mapper.toDto(emailAttempt);
    }

    @Override
    @Transactional
    public boolean claim(UUID id, Duration sendingTimeout) {
        Instant now = Instant.now();
        return repository.claim(id, now, now.minus(sendingTimeout)) == 1;
    }

    @Override
    @Transactional
    public boolean markSent(UUID id) {
        return repository.markSent(id, Instant.now()) == 1;
    }

    @Override
    @Transactional
    public boolean markForRetry(UUID id, String error) {
        return repository.markForRetry(id, abbreviate(error), Instant.now()) == 1;
    }

    @Override
    @Transactional
    public boolean markFailed(UUID id, String error) {
        return repository.markFailed(id, abbreviate(error), Instant.now()) == 1;
    }

    @Override
    @Transactional(readOnly = true)
    public EmailAttemptDTO get(UUID id) {
        return repository.findById(id)
                .map(mapper::toDto)
                .orElseThrow(() -> new IllegalStateException("Email attempt not found: " + id));
    }

    private String abbreviate(String error) {
        if (error == null || error.length() <= MAX_ERROR_LENGTH) {
            return error;
        }
        return error.substring(0, MAX_ERROR_LENGTH);
    }
}
