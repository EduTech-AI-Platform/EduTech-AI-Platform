package fa.training.courseservice.init;

import fa.training.courseservice.course_manager.entites.TechnicalGroup;
import fa.training.courseservice.course_manager.entites.Topic;
import fa.training.courseservice.course_manager.enums.TopicStatus;
import fa.training.courseservice.course_manager.repositories.TechnicalGroupRepository;
import fa.training.courseservice.course_manager.repositories.TopicRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Slf4j
@Order(15)
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TopicDataInitializer implements CommandLineRunner {

    TopicRepository topicRepository;
    TechnicalGroupRepository technicalGroupRepository;

    @Override
    @Transactional
    public void run(String... args) {
        if (topicRepository.count() > 0) return;
        List<TechnicalGroup> existingGroups = technicalGroupRepository.findAll();
        if (existingGroups.isEmpty()) {
            log.info("No TechnicalGroup found in database. Skipping Topic seeding because TechnicalGroup is managed by another team member.");
            return;
        }

        TechnicalGroup defaultGroup = existingGroups.get(0);
        TechnicalGroup autoTestGroup = existingGroups.stream()
                .filter(g -> "AUTO_TEST".equalsIgnoreCase(g.getCode()))
                .findFirst()
                .orElse(defaultGroup);
        TechnicalGroup javaGroup = existingGroups.stream()
                .filter(g -> "JAVA".equalsIgnoreCase(g.getCode()))
                .findFirst()
                .orElse(defaultGroup);

        // Seed 10 topics matching the UI mockup
        upsertTopic("L4_AIQE_PSFR", "1.1", "AIQE Professional Skills & Final Readiness", autoTestGroup,
                TopicStatus.ACTIVE, new BigDecimal("6.5"), 2, new BigDecimal("7.0"),
                "Equip trainees with workplace readiness, defect triage, and final interview readiness.");

        upsertTopic("L4_AIQE_PBAAD", "1.1", "AIQE Project-Based AI Agent Development", autoTestGroup,
                TopicStatus.ACTIVE, new BigDecimal("6.5"), 1, new BigDecimal("7.0"),
                "Build autonomous test agents using Playwright MCP and dynamic tool calling.");

        upsertTopic("L3_AIQE_AOCE", "1.1", "AIQE Agent Optimization & CI Execution", autoTestGroup,
                TopicStatus.ACTIVE, new BigDecimal("6.0"), 2, new BigDecimal("7.0"),
                "Optimize agent execution performance and automate CI/CD pipeline triggers.");

        upsertTopic("L3_AIQE_AALE", "1.1", "AIQE AI Agent Architecture & Live Execution", autoTestGroup,
                TopicStatus.ACTIVE, new BigDecimal("6.0"), 2, new BigDecimal("7.0"),
                "Understand agent runtime loops, stateful sessions, and distributed execution.");

        upsertTopic("L3_AIQE_PMLM", "1.1", "AIQE Playwright MCP & Locator Mastery", autoTestGroup,
                TopicStatus.ACTIVE, new BigDecimal("6.0"), 2, new BigDecimal("7.0"),
                "Master dynamic resilient locators, shadow DOM navigation, and headless browser debugging.");

        upsertTopic("L3_AIQE_ADALA", "1.0", "AIQE AI-Assisted Defect, API & Log Analysis", autoTestGroup,
                TopicStatus.ACTIVE, new BigDecimal("6.0"), 2, new BigDecimal("7.0"),
                "Leverage LLM reasoning for automated stack trace triage and API failure classification.");

        upsertTopic("L3_AIQE_ARTD", "1.0", "AIQE AI-Assisted Requirement & Test Design", autoTestGroup,
                TopicStatus.ACTIVE, new BigDecimal("6.0"), 2, new BigDecimal("7.0"),
                "Transform user stories and PRDs into comprehensive test coverage specifications.");

        upsertTopic("L2_AIQE_FPE", "1.0", "AIQE Foundation & Prompt Engineering", autoTestGroup,
                TopicStatus.ACTIVE, new BigDecimal("6.0"), 2, new BigDecimal("7.0"),
                "Foundational prompt patterns, zero-shot/few-shot testing, and hallucination reduction.");

        upsertTopic("L2_AIQE_MTPTD", "1.0", "AIQE Manual Testing Project & Test Design", autoTestGroup,
                TopicStatus.ACTIVE, new BigDecimal("6.0"), 2, new BigDecimal("7.0"),
                "Core test case design techniques: boundary value analysis and equivalence partitioning.");

        upsertTopic("L2_AIQE_FPR", "1.0", "AIQE QA Foundations & Program Readiness", autoTestGroup,
                TopicStatus.ACTIVE, new BigDecimal("6.0"), 2, new BigDecimal("7.0"),
                "Software development lifecycle, agile testing fundamentals, and quality gates.");

        // Java Topic matching the search input in the mockup
        upsertTopic("JAVA_CORE_01", "1.0", "Java Language Programing", javaGroup,
                TopicStatus.ACTIVE, new BigDecimal("6.0"), 2, new BigDecimal("7.0"),
                "Core Java syntax, OOP, Collections, Concurrency, and Stream API.");

        // Topic matching the Detail page screenshot: L2_JA_ORM
        upsertTopic("L2_JA_ORM", "2.0", "[NFP] ORM Framework - Hibernate", javaGroup,
                TopicStatus.ACTIVE, new BigDecimal("6.0"), 2, new BigDecimal("7.0"),
                "Comprehensive JPA and Hibernate persistence, entity relations, and caching.");

        log.info("Ensured topic seed data with {} topics initialized.", 12);
    }

    private void upsertTopic(String code, String version, String name, TechnicalGroup tg,
                             TopicStatus status, BigDecimal passingScore, int maxRetake, BigDecimal retakeCap,
                             String objectives) {
        Topic topic = topicRepository.findByCodeAndVersion(code, version)
                .orElseGet(Topic::new);

        topic.setCode(code);
        topic.setVersion(version);
        topic.setName(name);
        topic.setTechnicalGroup(tg);
        topic.setStatus(status);
        topic.setPassingScore(passingScore);
        topic.setMaxRetakeCount(maxRetake);
        topic.setRetakeScoreCap(retakeCap);
        topic.setCourseObjectives(objectives);
        topic.setPassCriteriaNote("Total topic GPA >= " + passingScore + "/10");
        topic.setIsActive(true);

        topicRepository.save(topic);
    }
}
