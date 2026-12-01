package fa.training.assessmentservice.repository;

import fa.training.assessmentservice.domain.RubricVersion;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.repository.Repository;

import java.util.Optional;
import java.util.UUID;

public interface RubricVersionRepository extends Repository<RubricVersion, UUID> {

    // Service sẽ dùng để lưu phiên bản mới.
    RubricVersion save(RubricVersion rubricVersion);

    // Xem danh sách phiên bản của một Rubric trong tenant.
    Page<RubricVersion> findByRubric_IdAndTenantId(
            UUID rubricId,
            Long tenantId,
            Pageable pageable
    );

    // Lấy chính xác một phiên bản phục vụ xem hoặc đánh giá.
    Optional<RubricVersion>
    findByRubric_IdAndTenantIdAndVersionNumber(
            UUID rubricId,
            Long tenantId,
            Integer versionNumber
    );

    // Lấy version có số lớn nhất của Rubric trong tenant.
    Optional<RubricVersion>
    findTopByRubric_IdAndTenantIdOrderByVersionNumberDesc(
            UUID rubricId,
            Long tenantId
    );
}
