package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.base.crud.domain.BaseCrudRepository;
import fa.training.assessmentservice.base.crud.mapper.BaseCrudMapper;
import fa.training.assessmentservice.base.crud.service.BaseCrudServiceImpl;
import fa.training.assessmentservice.base.crud.spec.AutoSpecBuilder;
import fa.training.assessmentservice.base.crud.validation.ValidationContext;
import fa.training.assessmentservice.domain.Rubric;
import fa.training.assessmentservice.domain.RubricCriterion;
import fa.training.assessmentservice.domain.RubricVersion;
import fa.training.assessmentservice.dto.RubricCriterionDTO;
import fa.training.assessmentservice.dto.RubricDTO;
import fa.training.assessmentservice.dto.RubricFilter;
import fa.training.assessmentservice.dto.RubricVersionDTO;
import fa.training.assessmentservice.exception.ResourceNotFoundException;
import fa.training.assessmentservice.mapper.RubricMapper;
import fa.training.assessmentservice.helper.RubricScoreValidator;
import fa.training.assessmentservice.repository.RubricCriterionRepository;
import fa.training.assessmentservice.repository.RubricRepository;
import fa.training.assessmentservice.repository.RubricVersionRepository;
import fa.training.assessmentservice.service.RubricService;
import jakarta.transaction.Transactional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class RubricServiceImpl extends BaseCrudServiceImpl<Rubric, UUID, RubricDTO, RubricFilter> implements RubricService {

    private final RubricRepository rubricRepository;
    private final RubricMapper rubricMapper;
    private final RubricScoreValidator rubricScoreValidator;
    private final RubricVersionRepository rubricVersionRepository;
    private final RubricCriterionRepository rubricCriterionRepository;

    public RubricServiceImpl(AutoSpecBuilder autoSpecBuilder, RubricRepository rubricRepository, RubricMapper rubricMapper, RubricVersionRepository rubricVersionRepository, RubricCriterionRepository rubricCriterionRepository, RubricScoreValidator rubricScoreValidator) {
        super(autoSpecBuilder);
        this.rubricRepository = rubricRepository;
        this.rubricMapper = rubricMapper;
        this.rubricScoreValidator = rubricScoreValidator;
        this.rubricVersionRepository = rubricVersionRepository;
        this.rubricCriterionRepository = rubricCriterionRepository;
    }

    @Override
    protected BaseCrudRepository<Rubric, UUID> getRepository() {
        return rubricRepository;
    }

    @Override
    protected BaseCrudMapper<Rubric, RubricDTO> getMapper() {
        return rubricMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"title", "description"};
    }

    // Kế thừa update() từ BaseCrudServiceImpl để giữ đầy đủ:
    // beforeUpdate -> validation -> mapping -> saveAndFlush -> afterUpdate.

    @Override
    @Transactional
    public RubricDTO create(RubricDTO request) {
        return withCurrentCriteria(super.create(request));
    }

    @Override
    @Transactional
    public RubricDTO getById(UUID id) {
        return withCurrentCriteria(super.getById(id));
    }

    private RubricDTO withCurrentCriteria(RubricDTO response) {
        List<RubricCriterionDTO> criteria = rubricVersionRepository
                .findTopByRubric_IdAndTenantIdOrderByVersionNumberDesc(response.getId(), response.getTenantId())
                .map(this::loadCriteria)
                .orElseGet(List::of);
        response.setCriteria(criteria);
        return response;
    }

    @Override
    public Page<RubricDTO> getAll(Pageable pageable, String search, RubricFilter filter) {

        ValidationContext ctx = new ValidationContext();

        if (filter != null) {
            validateDateRange("createdRange", filter.getCreatedRange(), ctx);

            validateDateRange("updatedRange", filter.getUpdatedRange(), ctx);
        }

        // Filter không hợp lệ sẽ dừng ở đây, chưa gọi repository.
        ctx.throwIfErrors();

        // Dùng lại search, filter, sort và pagination của base.
        return super.getAll(pageable, search, filter);
    }

    private void validateDateRange(String field, List<LocalDateTime> range, ValidationContext ctx) {

        // Không truyền khoảng ngày thì không áp dụng bộ lọc này.
        if (range == null) {
            return;
        }

        // AutoSpecBuilder dùng BETWEEN nên cần đúng hai mốc.
        if (range.size() != 2) {
            ctx.add(field, "Date range must contain exactly two values");
            return;
        }

        LocalDateTime from = range.get(0);
        LocalDateTime to = range.get(1);

        if (from == null || to == null) {
            ctx.add(field, "Both start and end dates are required");
            return;
        }

        // Cho phép hai mốc bằng nhau.
        if (from.isAfter(to)) {
            ctx.add(field, "Start date must not be after end date");
        }
    }

    @Override
    protected void beforeCreate(Rubric entity, RubricDTO request, ValidationContext ctx) {
        // Rubric chưa có tiêu chí vẫn có thể được chuẩn bị trước.
        if (request.getCriteria() != null) {
            rubricScoreValidator.validate(request.getCriteria(), ctx);
        }
    }

    @Override
    protected void afterCreate(Rubric entity, RubricDTO request) {

        // Lưu version trước để có ID liên kết với tiêu chí.
        RubricVersion version = rubricVersionRepository.save(new RubricVersion(entity, 1));

        saveCriteria(version, request.getCriteria());
    }

    @Override
    @Transactional
    public RubricDTO update(UUID id, RubricDTO request) {

        // Lấy khóa trước khi base tải và cập nhật entity.
        rubricRepository.findForUpdate(id).orElseThrow(() -> new ResourceNotFoundException("Rubric not found"));

        // Giữ luồng validation, mapping và các hook của base.
        return withCurrentCriteria(super.update(id, request));
    }

    @Override
    protected void beforeUpdate(Rubric entity, RubricDTO request, ValidationContext ctx) {

        if (request.getCriteria() != null) {
            rubricScoreValidator.validate(request.getCriteria(), ctx);
            ctx.throwIfErrors();
        }

        boolean hasHistory = rubricVersionRepository.findTopByRubric_IdAndTenantIdOrderByVersionNumberDesc(entity.getId(), entity.getTenantId()).isPresent();

        if (!hasHistory) {
            // Rubric đã tồn tại trước khi triển khai versioning:
            // giữ lại nội dung cũ trước khi mapper thay đổi entity.
            rubricVersionRepository.save(new RubricVersion(entity, 1));
        }
    }

    @Override
    protected void afterUpdate(Rubric entity, RubricDTO request) {

        RubricVersion latest = rubricVersionRepository.findTopByRubric_IdAndTenantIdOrderByVersionNumberDesc(entity.getId(), entity.getTenantId()).orElseThrow(() -> new IllegalStateException("Rubric version history is missing"));

        List<RubricCriterionDTO> criteria = request.getCriteria();

        if (criteria == null) {
            // Không gửi danh sách mới: sao chép nội dung tiêu chí cũ.
            criteria = loadCriteria(latest);
        }

        if (request.getCriteria() == null && !criteria.isEmpty()) {
            // Bản cũ chưa có maxScore phải được bổ sung ở một version mới.
            ValidationContext scoreErrors = new ValidationContext();
            rubricScoreValidator.validate(criteria, scoreErrors);
            scoreErrors.throwIfErrors();
        }

        int nextVersion = Math.addExact(latest.getVersionNumber(), 1);

        RubricVersion newVersion = rubricVersionRepository.save(new RubricVersion(entity, nextVersion));

        // Tạo bản ghi mới, không sửa tiêu chí của version trước.
        saveCriteria(newVersion, criteria);
    }

    @Override
    @Transactional
    public Page<RubricVersionDTO> getVersions(UUID rubricId, Pageable pageable) {

        Rubric rubric = findRubricOrThrow(rubricId);

        return rubricVersionRepository.findByRubric_IdAndTenantId(rubric.getId(), rubric.getTenantId(), pageable).map(version -> toVersionDTO(version, rubricId));
    }

    @Override
    @Transactional
    public RubricVersionDTO getVersion(UUID rubricId, Integer versionNumber) {

        ValidationContext ctx = new ValidationContext();

        if (versionNumber == null || versionNumber < 1) {
            ctx.add("versionNumber", "Version number must be greater than zero");
        }

        ctx.throwIfErrors();

        Rubric rubric = findRubricOrThrow(rubricId);

        RubricVersion version = rubricVersionRepository.findByRubric_IdAndTenantIdAndVersionNumber(rubric.getId(), rubric.getTenantId(), versionNumber).orElseThrow(() -> new ResourceNotFoundException("Rubric version not found"));

        return toVersionDTO(version, rubricId);
    }

    private Rubric findRubricOrThrow(UUID rubricId) {
        return rubricRepository.findById(rubricId).orElseThrow(() -> new ResourceNotFoundException("Rubric not found"));
    }

    private RubricVersionDTO toVersionDTO(RubricVersion version, UUID rubricId) {

        // Chỉ lấy dữ liệu được lưu trong version.
        // Không lấy title/description từ Rubric hiện tại.
        return new RubricVersionDTO(version.getId(), rubricId, version.getVersionNumber(), version.getTitle(), version.getDescription(), version.getCreatedAt(), version.getCreatedBy(), loadCriteria(version), version.getTenantId()
        );
    }

    private void saveCriteria(RubricVersion version, List<RubricCriterionDTO> criteria) {

        // Create không gửi criteria thì chưa có tiêu chí để lưu.
        if (criteria == null) {
            return;
        }

        for (int index = 0; index < criteria.size(); index++) {
            RubricCriterionDTO item = criteria.get(index);

            // Mỗi version có các bản ghi tiêu chí riêng.
            RubricCriterion criterion = new RubricCriterion(version, item.getName(), item.getDescription(), index + 1, item.getMaxScore());

            rubricCriterionRepository.save(criterion);
        }
    }

    private List<RubricCriterionDTO> loadCriteria(RubricVersion version) {

        return rubricCriterionRepository.findByRubricVersion_IdAndTenantIdOrderByDisplayOrderAsc(version.getId(), version.getTenantId()).stream().map(criterion -> {
            RubricCriterionDTO dto = new RubricCriterionDTO();
            dto.setCriterionId(criterion.getId());
            dto.setDisplayOrder(criterion.getDisplayOrder());
            dto.setMaxScore(criterion.getMaxScore());
            dto.setName(criterion.getName());
            dto.setDescription(criterion.getDescription());
            return dto;
        }).toList();
    }
}
