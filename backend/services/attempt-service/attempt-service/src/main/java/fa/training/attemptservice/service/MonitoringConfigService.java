package fa.training.attemptservice.service;

import fa.training.attemptservice.base.crud.service.BaseCrudService;
import fa.training.attemptservice.dto.MonitoringConfigDTO;
import fa.training.attemptservice.dto.MonitoringConfigFilter;

import java.util.UUID;

public interface MonitoringConfigService extends BaseCrudService<UUID, MonitoringConfigDTO, MonitoringConfigFilter> {
}
