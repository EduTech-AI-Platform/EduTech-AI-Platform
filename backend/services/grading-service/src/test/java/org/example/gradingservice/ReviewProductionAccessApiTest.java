package org.example.gradingservice;

import java.util.Set;
import java.util.UUID;
import org.example.gradingservice.dto.ReviewAuthenticatedPrincipal;
import org.example.gradingservice.enums.ReviewPermission;
import org.example.gradingservice.service.ReviewTenantStatusProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import static org.mockito.Mockito.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ActiveProfiles("prod")
@AutoConfigureMockMvc
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:review-production-access;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop", "app.api.title=Test", "app.api.description=Test", "app.api.version=test",
        "app.api.contact.name=Test", "app.api.contact.email=test@example.invalid", "eureka.client.enabled=false",
        "spring.cloud.discovery.enabled=false"
})
class ReviewProductionAccessApiTest {
    private static final String BASE = "/api/v1/answer-reviews";
    @Autowired private MockMvc mvc;
    @MockitoBean private ReviewTenantStatusProvider tenants;
    @BeforeEach void active() { when(tenants.isActive(1L)).thenReturn(true); }
    private RequestPostProcessor actor(ReviewPermission... permissions) {
        ReviewAuthenticatedPrincipal principal = new ReviewAuthenticatedPrincipal(UUID.randomUUID(), 1L,
                Set.of(permissions), Set.of());
        return authentication(UsernamePasswordAuthenticationToken.authenticated(principal, "", Set.of()));
    }
    @org.springframework.beans.factory.annotation.Autowired private org.example.gradingservice.repository.SubmissionReviewAssignmentRepository instructorAssignments;
    @MockitoBean private org.example.gradingservice.service.ReviewInstructorProvider instructorProvider;
    @Test void moderatorMustMatchTenantTeachingScopeAndResponsibleInstructor() throws Exception {
        UUID assessment=UUID.randomUUID(), owner=UUID.randomUUID(), assignedTeacher=UUID.randomUUID();
        org.example.gradingservice.domain.SubmissionReviewAssignment parent=new org.example.gradingservice.domain.SubmissionReviewAssignment();
        parent.setTenantId(1L); parent.setAssessmentId(assessment); parent.setAssessmentTitle("Scoped work"); parent.setSubmissionId(UUID.randomUUID());
        parent.setOwnerId(owner); parent.setReviewerId(UUID.randomUUID()); parent.setType(org.example.gradingservice.enums.ReviewType.PEER);
        parent.setRubricId(UUID.randomUUID()); parent.setVersionNumber(1); parent.setAssignedAt(java.time.Instant.now());
        instructorAssignments.saveAndFlush(parent);
        when(instructorProvider.responsibleInstructor(1L,assessment)).thenReturn(new org.example.gradingservice.dto.ReviewInstructor(assignedTeacher,"teacher@example.test"));
        org.example.gradingservice.dto.ReviewAuthenticatedPrincipal wrongScope=new org.example.gradingservice.dto.ReviewAuthenticatedPrincipal(assignedTeacher,1L,Set.of(ReviewPermission.MODERATE),Set.of());
        mvc.perform(get(BASE+"/instructor/assignments/"+parent.getId()).with(authentication(UsernamePasswordAuthenticationToken.authenticated(wrongScope,"",Set.of())))).andExpect(status().isForbidden());
        org.example.gradingservice.dto.ReviewAuthenticatedPrincipal wrongTeacher=new org.example.gradingservice.dto.ReviewAuthenticatedPrincipal(UUID.randomUUID(),1L,Set.of(ReviewPermission.MODERATE),Set.of(assessment));
        mvc.perform(get(BASE+"/instructor/assignments/"+parent.getId()).with(authentication(UsernamePasswordAuthenticationToken.authenticated(wrongTeacher,"",Set.of())))).andExpect(status().isForbidden());
        when(tenants.isActive(2L)).thenReturn(true);
        org.example.gradingservice.dto.ReviewAuthenticatedPrincipal wrongTenant=new org.example.gradingservice.dto.ReviewAuthenticatedPrincipal(assignedTeacher,2L,Set.of(ReviewPermission.MODERATE),Set.of(assessment));
        mvc.perform(get(BASE+"/instructor/assignments/"+parent.getId()).with(authentication(UsernamePasswordAuthenticationToken.authenticated(wrongTenant,"",Set.of())))).andExpect(status().isNotFound());
        instructorAssignments.delete(parent);
    }
    @Test void instructorEndpointsRequireDedicatedPermission() throws Exception {
        mvc.perform(get(BASE+"/instructor/assignments")).andExpect(status().isUnauthorized());
        mvc.perform(get(BASE+"/instructor/assignments").with(actor(ReviewPermission.ASSIGN))).andExpect(status().isForbidden());
        mvc.perform(get(BASE+"/instructor/assignments").with(actor(ReviewPermission.MODERATE))).andExpect(status().isOk());
        mvc.perform(post(BASE+"/assignments/"+UUID.randomUUID()+"/ai-proposals").with(actor(ReviewPermission.READ))
                .contentType(MediaType.APPLICATION_JSON).content("{\"requestId\":\""+UUID.randomUUID()+"\"}")).andExpect(status().isForbidden());
    }
    @Test void managementRequiresAuthenticationAndAssignmentPermission() throws Exception {
        String path = BASE + "/assignments/" + UUID.randomUUID();
        mvc.perform(get(path + "/management")).andExpect(status().isUnauthorized());
        mvc.perform(patch(path).contentType(MediaType.APPLICATION_JSON).content("{\"expectedVersion\":0,\"dueAt\":null}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(delete(BASE + "/assessments/" + UUID.randomUUID() + "/assignments").param("type", "PEER").param("expectedVersion", "0")).andExpect(status().isUnauthorized());
        String commonPath = BASE + "/assessments/" + UUID.randomUUID() + "/assignments";
        mvc.perform(patch(commonPath).param("type", "PEER").contentType(MediaType.APPLICATION_JSON).content("{\"expectedVersion\":0,\"dueAt\":null}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(patch(commonPath).param("type", "PEER").with(actor(ReviewPermission.READ)).contentType(MediaType.APPLICATION_JSON).content("{\"expectedVersion\":0,\"dueAt\":null}"))
                .andExpect(status().isForbidden());
        mvc.perform(get(path + "/management").with(actor(ReviewPermission.READ))).andExpect(status().isForbidden());
        mvc.perform(patch(path).with(actor(ReviewPermission.SUBMIT)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"expectedVersion\":0,\"dueAt\":null}")).andExpect(status().isForbidden());
        mvc.perform(delete(BASE + "/assessments/" + UUID.randomUUID() + "/assignments").param("type", "PEER").with(actor(ReviewPermission.READ)).param("expectedVersion", "0")).andExpect(status().isForbidden());
    }

    @Test void managerListRequiresAssignAndFiltersByAuthenticatedAssessmentScope() throws Exception {
        mvc.perform(get(BASE + "/management/assignments")).andExpect(status().isUnauthorized());
        mvc.perform(get(BASE + "/management/assignments").with(actor(ReviewPermission.READ))).andExpect(status().isForbidden());
        mvc.perform(get(BASE + "/management/assignments").with(actor(ReviewPermission.ASSIGN)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        when(tenants.isActive(1L)).thenReturn(false);
        mvc.perform(get(BASE + "/management/assignments").with(actor(ReviewPermission.ASSIGN))).andExpect(status().isForbidden());
    }

    @Test void anonymousRequestsAre401AndCorrelationHeaderIsReturned() throws Exception {
        mvc.perform(get(BASE + "/assignments")).andExpect(status().isUnauthorized())
                .andExpect(header().exists("X-Correlation-ID"));
    }
    @Test void readRequiresPermissionAndTenantMustStillBeActive() throws Exception {
        mvc.perform(get(BASE + "/assignments").with(actor())).andExpect(status().isForbidden());
        mvc.perform(get(BASE + "/assignments").with(actor(ReviewPermission.READ))).andExpect(status().isOk());
        when(tenants.isActive(1L)).thenReturn(false);
        mvc.perform(get(BASE + "/assignments").with(actor(ReviewPermission.READ))).andExpect(status().isForbidden());
    }
    @Test void readPermissionDoesNotAllowSubmittingOrSeeingReceivedResults() throws Exception {
        mvc.perform(get(BASE + "/submissions/" + UUID.randomUUID() + "/received-reviews")
                .with(actor(ReviewPermission.READ))).andExpect(status().isForbidden());
        String body = "{\"answers\":[{\"requestId\":\"" + UUID.randomUUID() + "\",\"answerId\":\"" + UUID.randomUUID()
                + "\",\"type\":\"SELF\",\"criteria\":[{\"criterionId\":\"" + UUID.randomUUID() + "\",\"score\":1,\"comment\":\"Reasoned feedback\"}]}]}";
        mvc.perform(post(BASE + "/assignments/" + UUID.randomUUID() + "/reviews/batch")
                .with(actor(ReviewPermission.READ)).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isForbidden());
    }
    @Test void managerNeedsAssessmentScopeBeforeLoadingOrWritingAssignments() throws Exception {
        String body = "{\"assessmentId\":\"" + UUID.randomUUID() + "\",\"rubricId\":\"" + UUID.randomUUID() + "\",\"versionNumber\":1}";
        mvc.perform(post(BASE + "/assignments?type=PEER").with(actor(ReviewPermission.ASSIGN))
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isForbidden());
    }
    @Test void correlationIdIsPreservedAndMalformedValuesAreReplaced() throws Exception {
        mvc.perform(get(BASE + "/assignments").with(actor(ReviewPermission.READ)).header("X-Correlation-ID", "review-test-123"))
                .andExpect(status().isOk()).andExpect(header().string("X-Correlation-ID", "review-test-123"));
        mvc.perform(get(BASE + "/assignments").with(actor(ReviewPermission.READ)).header("X-Correlation-ID", "invalid value"))
                .andExpect(status().isOk()).andExpect(result -> {
                    String value = result.getResponse().getHeader("X-Correlation-ID");
                    assertThat(UUID.fromString(value)).isNotNull();
                });
    }
    @Test void unmappedAuthPrincipalIs503InsteadOfTrustingDemoHeaders() throws Exception {
        mvc.perform(get(BASE + "/assignments").header("X-Dev-User", "20000000-0000-0000-0000-000000000001")
                .with(authentication(UsernamePasswordAuthenticationToken.authenticated("unmapped-user", "", Set.of()))))
                .andExpect(status().isServiceUnavailable());
    }
}
