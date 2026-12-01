package org.example.gradingservice;

import org.example.gradingservice.dto.*;
import org.example.gradingservice.helper.ReviewAuthIdentity;
import org.example.gradingservice.service.impl.DemoAssessmentClient;
import org.example.gradingservice.service.impl.DemoReviewDataAdapter;
import org.example.gradingservice.mapper.DemoSubmittedReviewMapper;
import org.example.gradingservice.enums.ReviewType;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.test.context.*;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import java.time.Instant;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ActiveProfiles({"dev","local-demo"})
@AutoConfigureMockMvc
@SpringBootTest(properties={
        "spring.datasource.url=jdbc:h2:mem:demo-assignment-adapter;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop", "eureka.client.enabled=false", "spring.cloud.discovery.enabled=false",
        "app.review.auth.enabled=true", "app.review.auth.active-tenants=122", "app.review.auth.dev-workflow-users=1,3",
        "app.review.auth.accounts.2.tenant-id=122",
        "app.review.auth.accounts.2.assessment-ids=e0121220-0000-4000-8000-000000000100",
        "app.review.auth.accounts.2.dev-participant-id=e0121220-0000-4000-8000-000000000211",
        "app.review.auth.accounts.1.tenant-id=122", "app.review.auth.accounts.3.tenant-id=122",
        "app.review.auth.accounts.1.assessment-ids=e0121220-0000-4000-8000-000000000100",
        "app.review.auth.accounts.3.assessment-ids=e0121220-0000-4000-8000-000000000100",
        "app.review.demo-submissions.enabled=true", "app.review.demo-submissions.instructor-auth-user-id=3",
        "app.review.demo-submissions.instructor-email=teacher@example.invalid",
        "app.review.dev-seed.enabled=false", "app.review.dev-assignment-seed.enabled=false",
        "app.review.outbox.delivery-enabled=false", "app.review.notifications.enabled=false"
})
class DemoReviewDataIntegrationTest {
    private static final AssessmentRubricTestServer RUBRICS = new AssessmentRubricTestServer();
    @DynamicPropertySource static void config(DynamicPropertyRegistry registry) {
        registry.add("app.review.assessment.base-url", RUBRICS::baseUrl);
    }
    @AfterAll static void close() { RUBRICS.close(); }
    @MockitoBean private DemoAssessmentClient assessment;
    @MockitoBean private JwtDecoder decoder;
    @MockitoBean private org.example.gradingservice.service.impl.ReviewAuthAccessClient access;
    @Autowired private MockMvc mvc;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private DemoReviewDataAdapter adapter;
    private DemoAssessmentPayload payload;
    private static UUID id(int number) { return UUID.fromString("e0121220-0000-4000-8000-"+String.format("%012d",number)); }

    @BeforeEach void setup() {
        for (String table : List.of("answer_review_criteria", "answer_reviews", "review_snapshot_criteria", "review_rubric_snapshots",
                "review_assignments", "submission_review_answers", "submission_review_assignments", "review_rounds", "review_allocation_locks")) jdbc.update("DELETE FROM "+table);
        when(decoder.decode("manager")).thenReturn(Jwt.withTokenValue("manager").header("alg","RS256").claim("uid",1L).claim("type","AccessToken").build());
        when(access.globalPermissions("manager")).thenReturn(Set.of());
        when(decoder.decode("student")).thenReturn(Jwt.withTokenValue("student").header("alg","RS256").claim("uid",2L).claim("type","AccessToken").build());
        when(access.globalPermissions("student")).thenReturn(Set.of("ASSESSMENT_TAKE"));
        when(decoder.decode("teacher")).thenReturn(Jwt.withTokenValue("teacher").header("alg","RS256").claim("uid",3L).claim("type","AccessToken").build());
        when(access.globalPermissions("teacher")).thenReturn(Set.of());
        payload = new DemoAssessmentPayload();
        List<DemoAssessmentPayload.Work> works = new ArrayList<>();
        for (int index=0;index<2;index++) {
            DemoAssessmentPayload.Work work = new DemoAssessmentPayload.Work();
            work.setAttemptId(id(301+index)); work.setParticipantId(id(211+index)); work.setAssessmentId(id(100)); work.setAssessmentTitle("Saved essay assessment");
            work.setStatus("SUBMITTED"); work.setSubmittedAt(Instant.now());
            List<DemoAssessmentPayload.Answer> answers = new ArrayList<>();
            for (int order=1;order<=3;order++) {
                DemoAssessmentPayload.Answer answer = new DemoAssessmentPayload.Answer();
                answer.setAnswerId(id(310+index*10+order)); answer.setQuestionOrder(order);
                answer.setQuestionContent("Question "+order); answer.setAnswerContent("Saved answer "+index+"/"+order); answers.add(answer);
            }
            work.setAnswers(answers); works.add(work);
        }
        payload.setSubmissions(works); when(assessment.load()).thenReturn(payload);
        RUBRICS.status=200; RUBRICS.overrideBody=AssessmentRubricTestServer.validBody("122",id(10).toString());
    }
    private String request() { return "{\"assessmentId\":\""+id(100)+"\",\"rubricId\":\""+id(10)+"\",\"versionNumber\":1}"; }

    @Test void assignsSavedPeerAndSelfWorksWithRealAuthAndImmutableRubricSnapshots() throws Exception {
        for (String type : List.of("PEER","SELF")) {
            mvc.perform(post("/api/v1/answer-reviews/assignments").param("type",type)
                    .header("Authorization","Bearer manager").contentType("application/json").content(request()))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.createdCount").value(2));
        }
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_assignments",Integer.class)).isEqualTo(12);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM review_rubric_snapshots",Integer.class)).isEqualTo(12);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM submission_review_assignments WHERE type='PEER' AND reviewer_id=owner_id",Integer.class)).isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM submission_review_assignments WHERE type='SELF' AND reviewer_id=owner_id",Integer.class)).isEqualTo(2);
        assertThat(RUBRICS.lastAuthorization).isEqualTo("Bearer manager");
        mvc.perform(post("/api/v1/answer-reviews/assignments").param("type","PEER")
                .header("Authorization","Bearer manager").contentType("application/json").content(request()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.createdCount").value(0)).andExpect(jsonPath("$.reusedCount").value(2));
    }

    @Test void assignsInstructorToConfiguredTeacherRatherThanManagerOrGuest() throws Exception {
        mvc.perform(post("/api/v1/answer-reviews/assignments").param("type","INSTRUCTOR")
                .header("Authorization","Bearer manager").contentType("application/json").content(request()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.createdCount").value(2));
        assertThat(jdbc.queryForList("SELECT DISTINCT reviewer_id FROM submission_review_assignments",UUID.class))
                .containsExactly(ReviewAuthIdentity.reviewerId(122L,3L));
    }

    @Test void rejectsForeignScopeUnsubmittedContentAndChangedOwnerRelationship() {
        assertThatThrownBy(() -> adapter.submitted(13L,id(100))).isInstanceOf(ReviewIntegrationUnavailableException.class);
        verifyNoInteractions(assessment);
        payload.getSubmissions().get(0).setStatus("IN_PROGRESS");
        assertThatThrownBy(() -> adapter.submitted(122L,id(100))).isInstanceOf(ReviewIntegrationUnavailableException.class);
        payload.getSubmissions().get(0).setStatus("SUBMITTED");
        assertThat(adapter.eligible(new ReviewEligibilityContext(122L,id(100),id(301),id(311),id(212),id(211),ReviewType.PEER))).isTrue();
        assertThat(adapter.eligible(new ReviewEligibilityContext(122L,id(100),id(301),id(321),id(212),id(211),ReviewType.PEER))).isFalse();
        assertThat(adapter.eligible(new ReviewEligibilityContext(122L,id(100),id(301),null,id(211),id(211),ReviewType.PEER))).isFalse();
        assertThat(adapter.eligible(new ReviewEligibilityContext(122L,id(100),id(301),null,UUID.randomUUID(),id(211),ReviewType.PEER))).isFalse();
        payload.getSubmissions().get(0).setParticipantId(id(212));
        assertThatThrownBy(() -> adapter.submitted(122L,id(100))).isInstanceOf(ReviewIntegrationUnavailableException.class);
    }

    @Test void rollsBackAllocationWhenRubricUpstreamFails() throws Exception {
        RUBRICS.status=503;
        mvc.perform(post("/api/v1/answer-reviews/assignments").param("type","PEER")
                .header("Authorization","Bearer manager").contentType("application/json").content(request()))
                .andExpect(status().isServiceUnavailable());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM submission_review_assignments",Integer.class)).isZero();
    }
    @Test void realStudentAccountSeesOwnPeerAssignmentSubmitsManuallyAndAwaitsTeacherReview() throws Exception {
        mvc.perform(post("/api/v1/answer-reviews/assignments").param("type","PEER")
                .header("Authorization","Bearer manager").contentType("application/json").content(request()))
                .andExpect(status().isOk());
        tools.jackson.databind.json.JsonMapper json = tools.jackson.databind.json.JsonMapper.builder().build();
        String listed = mvc.perform(get("/api/v1/answer-reviews/assignments").header("Authorization","Bearer student"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1)).andReturn().getResponse().getContentAsString();
        String assignment = json.readTree(listed).path("content").get(0).path("assignmentId").asText();
        String formBody = mvc.perform(get("/api/v1/answer-reviews/assignments/"+assignment+"/form").header("Authorization","Bearer student"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.submissionId").value(id(302).toString()))
                .andExpect(jsonPath("$.answers.length()").value(3)).andReturn().getResponse().getContentAsString();
        UUID other = jdbc.queryForObject("SELECT id FROM submission_review_assignments WHERE reviewer_id=?",UUID.class,id(212));
        mvc.perform(get("/api/v1/answer-reviews/assignments/"+other+"/form").header("Authorization","Bearer student"))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/answer-reviews/instructor/assignments").header("Authorization","Bearer student"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/answer-reviews/assignments/"+assignment+"/ai-proposals")
                .header("Authorization","Bearer student").contentType("application/json")
                .content("{\"requestId\":\""+UUID.randomUUID()+"\"}"))
                .andExpect(status().isForbidden());
        List<Map<String,Object>> answers = new ArrayList<>();
        for (tools.jackson.databind.JsonNode answer : json.readTree(formBody).path("answers")) {
            List<Map<String,Object>> criteria = new ArrayList<>();
            for (tools.jackson.databind.JsonNode criterion : answer.path("rubric").path("criteria")) {
                criteria.add(Map.of("criterionId",criterion.path("criterionId").asText(),"score",criterion.path("maxScore").decimalValue(),"comment","Student manual feedback"));
            }
            answers.add(Map.of("answerId",answer.path("answerId").asText(),"requestId",UUID.randomUUID().toString(),"type","PEER","criteria",criteria));
        }
        mvc.perform(post("/api/v1/answer-reviews/assignments/"+assignment+"/reviews/batch")
                .header("Authorization","Bearer student").contentType("application/json").content(json.writeValueAsString(Map.of("answers",answers))))
                .andExpect(status().isCreated());
        mvc.perform(get("/api/v1/answer-reviews/instructor/assignments").header("Authorization","Bearer teacher"))
                .andExpect(status().isOk()).andExpect(jsonPath("$[?(@.assignmentId == '"+assignment+"')].approvalStatus")
                        .value(org.hamcrest.Matchers.contains("PENDING")));
    }
}
