package fa.training.attemptservice.controller;

import fa.training.attemptservice.base.crud.controller.BaseCrudController;
import fa.training.attemptservice.base.crud.dto.OnUpdate;
import fa.training.attemptservice.base.crud.service.BaseCrudService;
import fa.training.attemptservice.dto.MonitoringConfigDTO;
import fa.training.attemptservice.dto.MonitoringConfigFilter;
import fa.training.attemptservice.service.MonitoringConfigService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/monitoring-configs")
public class MonitoringConfigController extends BaseCrudController<UUID, MonitoringConfigDTO, MonitoringConfigFilter> {

    private final MonitoringConfigService monitoringConfigService;

    @Override
    protected BaseCrudService<UUID, MonitoringConfigDTO, MonitoringConfigFilter> getService() {
        return monitoringConfigService;
    }

    @Override
    @GetMapping("/{id}")
    public ResponseEntity<MonitoringConfigDTO> getById(@PathVariable UUID id) {
        return ResponseEntity.ok(monitoringConfigService.getById(id));
    }

    @Override
    @PutMapping("/{id}")
    public ResponseEntity<MonitoringConfigDTO> update(
            @PathVariable UUID id,
            @Validated(OnUpdate.class) @RequestBody MonitoringConfigDTO request
    ) {
        return ResponseEntity.ok(monitoringConfigService.update(id, request));
    }
}
