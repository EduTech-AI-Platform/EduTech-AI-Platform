package org.example.gradingservice.config;
import org.example.gradingservice.dto.ReviewInstructor;
import org.example.gradingservice.helper.DevReviewFixtures;
import org.example.gradingservice.service.ReviewInstructorProvider;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
@Configuration
public class ReviewInstructorConfig {
    @Bean @ConditionalOnMissingBean(ReviewInstructorProvider.class)
    public ReviewInstructorProvider reviewInstructorProvider(ObjectProvider<DevReviewFixtures> fixtures, ObjectProvider<org.example.gradingservice.service.impl.DemoReviewDataAdapter> localData) {
        return (tenant, assessment) -> {
            if (fixtures.getIfAvailable() != null && DevReviewFixtures.TENANT.equals(tenant)
                    && DevReviewFixtures.ASSESSMENT.equals(assessment))
                return new ReviewInstructor(DevReviewFixtures.CHARLIE, "instructor@example.invalid");
            if (localData.getIfAvailable() != null) return localData.getObject().instructor(tenant, assessment);
            throw new ReviewIntegrationUnavailableException("Responsible instructor integration is not configured");
        };
    }
}
