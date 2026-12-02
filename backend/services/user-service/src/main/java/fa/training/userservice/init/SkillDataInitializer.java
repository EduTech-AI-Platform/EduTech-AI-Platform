package fa.training.userservice.init;

import fa.training.userservice.usermanagement.rbac.category.SkillCategory;
import fa.training.userservice.usermanagement.rbac.category.SkillCategoryRepository;
import fa.training.userservice.usermanagement.rbac.skill.Skill;
import fa.training.userservice.usermanagement.rbac.skill.SkillRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Order(4)
@Component
@RequiredArgsConstructor
public class SkillDataInitializer implements CommandLineRunner {

    private final SkillRepository skillRepository;
    private final SkillCategoryRepository skillCategoryRepository;

    @Override
    @Transactional
    public void run(String... args) {
        log.info("Initiating Skill seed data...");

        // Frontend Skills
        ensureSkill("REACT", "ReactJS / Next.js", "Frontend");
        ensureSkill("JS", "ReactJS / TypeScript", "Frontend");
        ensureSkill("VUE", "Vue.js / Nuxt", "Frontend");
        ensureSkill("ANGULAR", "Angular Framework", "Frontend");
        ensureSkill("HTML_CSS", "HTML5 / CSS3 / TailwindCSS", "Frontend");

        // Backend Skills
        ensureSkill("JAVA", "Java / Spring Boot", "Backend");
        ensureSkill("NODE", "Node.js / Express / NestJS", "Backend");
        ensureSkill("PYTHON", "Python / FastAPI / Django", "Backend");
        ensureSkill("NET", ".NET Core / C#", "Backend");
        ensureSkill("GOLANG", "Go / Golang", "Backend");

        // Database Skills
        ensureSkill("SQL", "PostgreSQL / MySQL", "Database");
        ensureSkill("POSTGRES", "PostgreSQL", "Database");
        ensureSkill("MYSQL", "MySQL / MariaDB", "Database");
        ensureSkill("MONGODB", "MongoDB / NoSQL", "Database");
        ensureSkill("REDIS", "Redis Cache", "Database");

        // Cloud / DevOps Skills
        ensureSkill("AWS", "Amazon Web Services (AWS)", "Cloud/DevOps");
        ensureSkill("AZURE", "Microsoft Azure", "Cloud/DevOps");
        ensureSkill("DOCKER", "Docker & Kubernetes", "Cloud/DevOps");
        ensureSkill("CICD", "CI/CD (GitHub Actions / Jenkins)", "Cloud/DevOps");
        ensureSkill("LINUX", "Linux System Administration", "Cloud/DevOps");

        // Soft Skills
        ensureSkill("ENG", "English Communication", "Soft Skills");
        ensureSkill("TEAMWORK", "Teamwork & Collaboration", "Soft Skills");
        ensureSkill("PROBLEM_SOLVING", "Problem Solving & Critical Thinking", "Soft Skills");
        ensureSkill("PRESENTATION", "Presentation & Communication", "Soft Skills");
        ensureSkill("AGILE", "Agile / Scrum Methodology", "Soft Skills");
        ensureSkill("JP", "Japanese Language (N3/N2/N1)", "Soft Skills");
        ensureSkill("AUTO-TEST", "Automation Testing (Selenium / Cypress)", "Soft Skills");

        log.info("Ensured seed skills data completed.");
    }

    private void ensureSkill(String code, String name, String categoryName) {
        SkillCategory category = ensureCategory(categoryName);

        skillRepository.findByCode(code).ifPresentOrElse(
                existingSkill -> {
                    existingSkill.setName(name);
                    existingSkill.setCategory(category);
                    skillRepository.save(existingSkill);
                },
                () -> {
                    Skill newSkill = new Skill();
                    newSkill.setCode(code);
                    newSkill.setName(name);
                    newSkill.setCategory(category);
                    newSkill.setIsActive(true);
                    skillRepository.save(newSkill);
                }
        );
    }

    private SkillCategory ensureCategory(String categoryName) {
        return skillCategoryRepository.findByName(categoryName)
                .orElseGet(() -> {
                    SkillCategory newCategory = SkillCategory.builder()
                            .name(categoryName)
                            .description(categoryName + " skills category")
                            .build();
                    return skillCategoryRepository.save(newCategory);
                });
    }
}