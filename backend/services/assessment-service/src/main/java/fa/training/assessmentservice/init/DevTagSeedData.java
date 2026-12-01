package fa.training.assessmentservice.init;

import fa.training.assessmentservice.dto.TagDTO;
import fa.training.assessmentservice.dto.TagGroupDTO;
import fa.training.assessmentservice.enums.QuestionEnums.CatalogStatus;
import fa.training.assessmentservice.enums.QuestionEnums.TagCategory;
import fa.training.assessmentservice.repository.TagGroupRepository;
import fa.training.assessmentservice.repository.TagRepository;
import fa.training.assessmentservice.service.TagGroupService;
import fa.training.assessmentservice.service.TagService;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.List;

@Component
@Profile("dev")
@ConditionalOnProperty(prefix = "app.seed.tags", name = "enabled", havingValue = "true")
@Order(1)
@RequiredArgsConstructor
public class DevTagSeedData implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DevTagSeedData.class);

    private static final List<SeedGroup> GROUPS = List.of(
            new SeedGroup("Programming Languages", TagCategory.TECHNOLOGY,
                    List.of("Java", "CSharp", "Python", "JavaScript", "SQL")),
            new SeedGroup("Web Development", TagCategory.TECHNOLOGY,
                    List.of("HTML", "CSS", "Spring Boot", "React", "REST API")),
            new SeedGroup("Computer Science Concepts", TagCategory.CONCEPT,
                    List.of("OOP", "Data Structures", "Algorithms", "Database", "Concurrency")),
            new SeedGroup("Learning Outcomes", TagCategory.LEARNING_OUTCOME,
                    List.of("Problem Solving", "Code Quality", "Debugging", "Testing", "Design"))
    );

    private final TagGroupRepository groups;
    private final TagRepository tags;
    private final TagGroupService groupService;
    private final TagService tagService;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        log.info("Starting development tag seeder for {} groups.", GROUPS.size());
        int createdTags = 0;
        for (var seed : GROUPS) {
            var normalizedName = normalize(seed.name());
            var group = groups.findByNormalizedName(normalizedName).orElseGet(() -> {
                var request = new TagGroupDTO();
                request.setName(seed.name());
                request.setCategory(seed.category());
                groupService.create(request);
                return groups.findByNormalizedName(normalizedName).orElseThrow();
            });
            if (group.getStatus() != CatalogStatus.ACTIVE) continue;

            for (var name : seed.tags()) {
                var existing = tags.findFirstByGroupIdAndNameIgnoreCase(group.getId(), name.strip());
                if (existing.isPresent()) continue;

                var request = new TagDTO();
                request.setGroupId(group.getId());
                request.setName(name);
                tagService.create(request);
                createdTags++;
            }
        }
        log.info("Development tag seeder completed; created {} tag(s).", createdTags);
    }

    private String normalize(String name) {
        return name.strip().toLowerCase(java.util.Locale.ROOT);
    }

    private record SeedGroup(String name, TagCategory category, List<String> tags) {}
}
