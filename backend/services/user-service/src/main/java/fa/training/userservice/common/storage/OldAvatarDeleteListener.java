package fa.training.userservice.common.storage;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class OldAvatarDeleteListener {

    private final StorageService storageService;

    @Async
    @EventListener
    public void handle(OldAvatarDeleteEvent event) {
        if (event == null || event.avatarUrl() == null || event.avatarUrl().isBlank()) {
            return;
        }
        try {
            storageService.deleteFile(event.avatarUrl());
        } catch (Exception exception) {
            log.warn("Could not delete old avatar asynchronously: {}", event.avatarUrl(), exception);
        }
    }
}
