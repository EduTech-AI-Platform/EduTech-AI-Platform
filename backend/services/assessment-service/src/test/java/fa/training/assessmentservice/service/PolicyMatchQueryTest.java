package fa.training.assessmentservice.service;

import fa.training.assessmentservice.domain.ExamPolicy;
import fa.training.assessmentservice.domain.ExamPolicyRule;
import fa.training.assessmentservice.domain.ExamPolicyVersion;
import fa.training.assessmentservice.enums.PolicyOwnerScope;
import fa.training.assessmentservice.repository.ExamPolicyVersionRepository;
import org.hibernate.boot.MetadataSources;
import org.hibernate.boot.registry.StandardServiceRegistryBuilder;
import org.hibernate.engine.spi.SessionFactoryImplementor;
import org.junit.jupiter.api.Test;
import org.springframework.data.jpa.repository.Query;

import static org.junit.jupiter.api.Assertions.assertNotNull;

class PolicyMatchQueryTest {
    @Test
    void matchingQueryResolvesThePolicyRulesAndLatestRevisionWithoutDatabaseAccess() throws Exception {
        var registry = new StandardServiceRegistryBuilder()
                .applySetting("hibernate.dialect", "org.hibernate.dialect.PostgreSQLDialect")
                .applySetting("hibernate.boot.allow_jdbc_metadata_access", false)
                .applySetting("hibernate.hbm2ddl.auto", "none")
                .applySetting("hibernate.connection.provider_class",
                        "org.hibernate.engine.jdbc.connections.internal.UserSuppliedConnectionProviderImpl")
                .build();
        try (var factory = new MetadataSources(registry).addAnnotatedClass(ExamPolicy.class)
                .addAnnotatedClass(ExamPolicyVersion.class).addAnnotatedClass(ExamPolicyRule.class)
                .buildMetadata().buildSessionFactory()) {
            String hql = ExamPolicyVersionRepository.class
                    .getMethod("findMatchingCandidates", Long.class, PolicyOwnerScope.class)
                    .getAnnotation(Query.class).value();
            var query = factory.unwrap(SessionFactoryImplementor.class).getQueryEngine()
                    .getHqlTranslator().translate(hql, ExamPolicyVersion.class);
            assertNotNull(query);
        } finally {
            StandardServiceRegistryBuilder.destroy(registry);
        }
    }
}
