package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.domain.AssessmentCategory;
import fa.training.assessmentservice.dto.AssessmentCategoryDTO;
import fa.training.assessmentservice.dto.AssessmentDTO;
import fa.training.assessmentservice.helper.DevAssessmentFixtures;
import fa.training.assessmentservice.helper.DevAssessmentFixtures.AssessmentSeed;
import fa.training.assessmentservice.repository.AssessmentCategoryRepository;
import fa.training.assessmentservice.repository.AssessmentRepository;
import fa.training.assessmentservice.service.AssessmentCategoryService;
import fa.training.assessmentservice.service.AssessmentService;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Component
@Profile("dev")
@ConditionalOnProperty(prefix = "app.seed.assessments", name = "enabled", havingValue = "true")
@RequiredArgsConstructor
public class DevAssessmentDataSeeder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DevAssessmentDataSeeder.class);

    private final AssessmentService assessmentService;
    private final AssessmentCategoryService assessmentCategoryService;
    private final AssessmentCategoryRepository assessmentCategoryRepository;
    private final AssessmentRepository assessmentRepository;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        AssessmentCategory category = findOrCreateCategory();
        int createdCount = 0;

        for (AssessmentSeed seed : DevAssessmentFixtures.assessments()) {
            boolean alreadySeeded = assessmentRepository
                    .findFirstByTitleAndCategory_IdAndVersionNumber(seed.title(), category.getId(), 1)
                    .isPresent();
            if (alreadySeeded) continue;

            AssessmentDTO request = new AssessmentDTO();
            request.setTitle(seed.title());
            request.setDescription(seed.description());
            request.setCategoryId(category.getId());
            request.setType(seed.type());
            request.setDurationMinutes(seed.durationMinutes());
            request.setMaxAttempts(seed.maxAttempts());
            request.setBanks(List.of());
            request.setIsActive(true);

            assessmentService.create(request);
            createdCount++;
        }

        log.info("Development assessment seeder created {} assessment(s).", createdCount);
    }

    private AssessmentCategory findOrCreateCategory() {
        return assessmentCategoryRepository.findByCodeIgnoreCase(DevAssessmentFixtures.CATEGORY_CODE)
                .orElseGet(() -> {
                    AssessmentCategoryDTO request = new AssessmentCategoryDTO();
                    request.setCode(DevAssessmentFixtures.CATEGORY_CODE);
                    request.setName(DevAssessmentFixtures.CATEGORY_NAME);
                    request.setDescription(DevAssessmentFixtures.CATEGORY_DESCRIPTION);
                    AssessmentCategoryDTO created = assessmentCategoryService.create(request);
                    return assessmentCategoryRepository.findById(created.getId()).orElseThrow();
                });
    }
}
