package fa.training.assessmentservice.service;

import fa.training.assessmentservice.base.crud.service.BaseCrudService;
import fa.training.assessmentservice.dto.RubricCriterionDTO;
import fa.training.assessmentservice.dto.RubricDTO;
import fa.training.assessmentservice.dto.RubricFilter;
import fa.training.assessmentservice.dto.RubricVersionDTO;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

public interface RubricService extends BaseCrudService<UUID, RubricDTO, RubricFilter> {

    // Danh sách phiên bản có phân trang.
    Page<RubricVersionDTO> getVersions(
            UUID rubricId,
            Pageable pageable
    );

    // Nội dung của một phiên bản xác định.
    RubricVersionDTO getVersion(
            UUID rubricId,
            Integer versionNumber
    );
}
