package org.example.gradingservice;

import org.example.gradingservice.config.AssessmentRubricProperties;
import org.example.gradingservice.dto.AssessmentRubricVersion;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.example.gradingservice.helper.AssessmentRubricValidator;
import org.example.gradingservice.helper.DevReviewFixtures;
import org.example.gradingservice.service.impl.AssessmentRubricHttpClient;
import org.junit.jupiter.api.Test;
import java.util.UUID;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AssessmentRubricHttpClientTest {
    private AssessmentRubricHttpClient client(AssessmentRubricTestServer server) {
        AssessmentRubricProperties properties = new AssessmentRubricProperties();
        properties.setBaseUrl(server.baseUrl());
        return new AssessmentRubricHttpClient(properties, new AssessmentRubricValidator());
    }
    @Test
    void requestsSelectedVersionAndMapsRealContract() {
        try (AssessmentRubricTestServer server = new AssessmentRubricTestServer()) {
            AssessmentRubricVersion result = client(server).getVersion(DevReviewFixtures.TENANT, UUID.fromString(AssessmentRubricTestServer.RUBRIC_ONE), 1);
            assertThat(server.lastPath).isEqualTo("/api/v1/rubric/" + AssessmentRubricTestServer.RUBRIC_ONE + "/versions/1");
            assertThat(result.getCriteria().get(0).getName()).isEqualTo("Criterion from assessment A");
            assertThat(result.getCriteria().get(0).getMaxScore()).isEqualByComparingTo("4");
        }
    }
    @Test
    void refusesOtherTenantWrongVersionAndInvalidScoreDistribution() {
        try (AssessmentRubricTestServer server = new AssessmentRubricTestServer()) {
            AssessmentRubricHttpClient client = client(server);
            String valid = AssessmentRubricTestServer.validBody(DevReviewFixtures.TENANT.toString(), AssessmentRubricTestServer.RUBRIC_ONE);
            for (String invalid : new String[]{
                    valid.replace("\"tenantId\":1", "\"tenantId\":2"),
                    valid.replace("\"versionNumber\":1", "\"versionNumber\":2"),
                    valid.replace("\"maxScore\":4", "\"maxScore\":5"),
                    valid.replace("\"criterionId\":\"43000000-0000-0000-0000-000000000002\"", "\"criterionId\":\"43000000-0000-0000-0000-000000000001\""),
                    "{}"}) {
                server.overrideBody = invalid;
                assertThatThrownBy(() -> client.getVersion(DevReviewFixtures.TENANT, UUID.fromString(AssessmentRubricTestServer.RUBRIC_ONE), 1))
                        .isInstanceOf(ReviewIntegrationUnavailableException.class);
            }
        }
    }
    @Test
    void refusesUpstreamFailureInsteadOfInventingRubric() {
        try (AssessmentRubricTestServer server = new AssessmentRubricTestServer()) {
            for (int status : new int[]{401, 403, 404, 500}) {
                server.status = status;
                assertThatThrownBy(() -> client(server).getVersion(DevReviewFixtures.TENANT, UUID.fromString(AssessmentRubricTestServer.RUBRIC_ONE), 1))
                        .isInstanceOf(ReviewIntegrationUnavailableException.class);
            }
        }
    }
    @Test void forwardsCurrentRequestBearerWithoutPersistingItAndPreservesConfiguredServiceToken() {
        org.springframework.mock.web.MockHttpServletRequest request = new org.springframework.mock.web.MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer request-test-token");
        org.springframework.web.context.request.RequestContextHolder.setRequestAttributes(new org.springframework.web.context.request.ServletRequestAttributes(request));
        try (AssessmentRubricTestServer server = new AssessmentRubricTestServer()) {
            AssessmentRubricHttpClient client = client(server);
            client.getVersion(1L,UUID.fromString(AssessmentRubricTestServer.RUBRIC_ONE),1);
            assertThat(server.lastAuthorization).isEqualTo("Bearer request-test-token");
            org.springframework.web.context.request.RequestContextHolder.resetRequestAttributes();
            client.getVersion(1L,UUID.fromString(AssessmentRubricTestServer.RUBRIC_ONE),1);
            assertThat(server.lastAuthorization).isNull();
            AssessmentRubricProperties properties = new AssessmentRubricProperties();
            properties.setBaseUrl(server.baseUrl()); properties.setBearerToken("service-test-token");
            org.springframework.web.context.request.RequestContextHolder.setRequestAttributes(new org.springframework.web.context.request.ServletRequestAttributes(request));
            new AssessmentRubricHttpClient(properties,new AssessmentRubricValidator()).getVersion(1L,UUID.fromString(AssessmentRubricTestServer.RUBRIC_ONE),1);
            assertThat(server.lastAuthorization).isEqualTo("Bearer service-test-token");
        } finally { org.springframework.web.context.request.RequestContextHolder.resetRequestAttributes(); }
    }
}
