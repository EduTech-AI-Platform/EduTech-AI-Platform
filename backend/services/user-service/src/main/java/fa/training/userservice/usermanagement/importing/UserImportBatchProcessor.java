package fa.training.userservice.usermanagement.importing;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class UserImportBatchProcessor {
    UserImportBatchService batchService;

    @Scheduled(fixedDelayString = "${app.usermanagement.import-queue-delay-ms:1500}")
    public void processNextBatch() {
        batchService.requeueStaleBatches();
        Long batchId = batchService.claimNextQueuedBatch();
        if (batchId == null) return;
        try {
            batchService.processBatch(batchId);
        } catch (Exception exception) {
            log.error("Could not process user import batch {}", batchId, exception);
        }
    }
}
