package fa.training.courseservice;

import fa.training.courseservice.course_manager.entites.*;
import fa.training.courseservice.course_manager.enums.*;
import fa.training.courseservice.course_manager.repositories.*;
import fa.training.courseservice.security.CurrentActor;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Acceptance checks against SRS-LMS-CM-001 v2.4. Failures retain the SRS expectation. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class SrsCourseManagementTests {
    @Autowired MockMvc mvc;
    @Autowired TechnicalGroupRepository groups;
    @Autowired TopicRepository topics;
    @Autowired TrainingProgramRepository programs;
    @Autowired TrainingClassRepository classes;
    @Autowired AcademyBrandRepository brands;
    @Autowired TraineeTypeRepository types;
    @Autowired EnrollmentRepository enrollments;
    @Autowired AttendanceRepository attendance;
    @Autowired fa.training.courseservice.course_manager.services.dashboard.CourseDashboardService dashboard;
    @Autowired TopicAssessmentRepository assessments;
    @Autowired AssessmentTypeRepository assessmentTypes;

    TechnicalGroup group;

    @BeforeEach
    void fixtures() {
        group = groups.save(TechnicalGroup.builder().code("SRS_GROUP").name("SRS group").build());
    }

    private MockHttpServletRequestBuilder asAdmin(MockHttpServletRequestBuilder request) {
        String[] permissions = ("ROLE_ADMIN TOPIC_READ TOPIC_CREATE TOPIC_UPDATE TOPIC_DELETE "
                + "TRAINING_PROGRAM_READ TRAINING_PROGRAM_CREATE TRAINING_PROGRAM_UPDATE TRAINING_PROGRAM_DELETE "
                + "TRAINING_CLASS_READ TRAINING_CLASS_CREATE TRAINING_CLASS_UPDATE TRAINING_CLASS_DELETE "
                + "CLASS_READ CLASS_CREATE CLASS_UPDATE CLASS_DELETE ENROLLMENT_READ ENROLLMENT_UPDATE "
                + "TRAINEE_TYPE_READ DELIVERY_TYPE_READ ASSESSMENT_TYPE_READ ACADEMY_BRAND_READ "
                + "TECHNICAL_GROUP_READ STAFF_ROLE_READ TRAINING_FORMAT_READ TRAINING_ROOM_READ "
                + "SLOT_SECTION_READ SLOT_PATTERN_READ HOLIDAY_READ CLASS_ACTIVITY_READ "
                + "TOPIC_CHAPTER_CREATE TOPIC_CHAPTER_READ TOPIC_SESSION_CREATE TOPIC_SESSION_READ "
                + "TOPIC_ASSESSMENT_READ TOPIC_ASSESSMENT_UPDATE").split(" ");
        return request.with(authentication(new UsernamePasswordAuthenticationToken(
                new CurrentActor(900001L, 1L, Set.of("ADMIN"), () -> Set.of(permissions), "srs@test.local", "SRS admin"),
                null, Arrays.stream(permissions).map(SimpleGrantedAuthority::new).toList())));
    }

    private MockHttpServletRequestBuilder withoutPermissions(MockHttpServletRequestBuilder request) {
        return request.with(authentication(new UsernamePasswordAuthenticationToken(
                new CurrentActor(900002L, 1L, Set.of("TRAINEE"), Set::of, "trainee@test.local", "SRS trainee"),
                null, java.util.List.of())));
    }

    private Topic topic(TopicStatus state) {
        return topics.saveAndFlush(Topic.builder().code("SRS_TOPIC").version("1.0").name("SRS topic")
                .technicalGroup(group).status(state).build());
    }

    private TrainingProgram program(ProgramStatus state) {
        return programs.saveAndFlush(TrainingProgram.builder().code("SRS_PROGRAM").version("1.0")
                .name("SRS program").technicalGroup(group).status(state).build());
    }

    private TrainingClass trainingClass(ClassStatus state) {
        return classes.saveAndFlush(TrainingClass.builder().code("SRS_CLASS").name("SRS class")
                .program(program(ProgramStatus.ACTIVE))
                .academyBrand(brands.findAll().getFirst()).traineeType(types.findAll().getFirst())
                .status(state).expectedStartDate(LocalDate.now().plusDays(1))
                .expectedEndDate(LocalDate.now().plusDays(10)).build());
    }

    private String topicJson(String extra) {
        return "{\"isActive\":true,\"code\":\"SRS_NEW\",\"version\":\"1.0\",\"name\":\"SRS new topic\",\"technicalGroupId\":"
                + group.getId() + extra + "}";
    }

    @ParameterizedTest
    @ValueSource(strings = {"topics", "training-programs", "training-classes", "trainee-types", "delivery-types",
            "assessment-types", "academy-brand", "technical-groups", "staff-roles", "training-formats",
            "training-rooms", "slot-sections", "slot-patterns", "holidays"})
    void uc01_11_15_37_39_catalogReadsWork(String path) throws Exception {
        mvc.perform(asAdmin(get("/api/" + path))).andExpect(status().isOk());
    }

    @ParameterizedTest
    @ValueSource(strings = {"topics", "training-programs", "training-classes", "trainee-types", "delivery-types"})
    void br32_anonymousIsUnauthorized(String path) throws Exception {
        mvc.perform(get("/api/" + path)).andExpect(status().isUnauthorized());
    }

    @ParameterizedTest
    @ValueSource(strings = {"topics", "training-programs", "training-classes", "trainee-types", "delivery-types"})
    void br32_missingAuthorityIsForbidden(String path) throws Exception {
        mvc.perform(withoutPermissions(get("/api/" + path))).andExpect(status().isForbidden());
    }

    @Test
    void uc02_validDraftTopicIsPersisted() throws Exception {
        mvc.perform(asAdmin(post("/api/topics")).contentType("application/json").content(topicJson("")))
                .andExpect(status().isOk());
        assertThat(topics.findAll().stream().filter(t -> "SRS_NEW".equals(t.getCode())).findFirst().orElseThrow().getStatus())
                .isEqualTo(TopicStatus.DRAFT);
    }

    @ParameterizedTest
    @CsvSource({"passingScore,-0.1", "passingScore,10.1", "retakeScoreCap,-0.1", "retakeScoreCap,10.1",
            "maxRetakeCount,-1", "maxRetakeCount,11"})
    void br04_createRejectsOutOfRangeValues(String field, String value) throws Exception {
        mvc.perform(asAdmin(post("/api/topics")).contentType("application/json")
                .content(topicJson(",\"" + field + "\":" + value))).andExpect(status().isBadRequest());
    }

    @ParameterizedTest
    @CsvSource({"passingScore,-0.1", "passingScore,10.1", "retakeScoreCap,-0.1", "retakeScoreCap,10.1",
            "maxRetakeCount,-1", "maxRetakeCount,11"})
    void br04_updateRejectsOutOfRangeValues(String field, String value) throws Exception {
        Topic t = topic(TopicStatus.DRAFT);
        mvc.perform(asAdmin(put("/api/topics/{id}", t.getId())).contentType("application/json")
                .content("{\"" + field + "\":" + value + "}")).andExpect(status().isBadRequest());
    }

    @Test
    void br01_duplicateCodeVersionIsRejected() throws Exception {
        topic(TopicStatus.DRAFT);
        mvc.perform(asAdmin(post("/api/topics")).contentType("application/json")
                .content(topicJson("").replace("SRS_NEW", "SRS_TOPIC"))).andExpect(status().isBadRequest());
    }

    @Test
    void br02_technicalGroupIsRequired() throws Exception {
        mvc.perform(asAdmin(post("/api/topics")).contentType("application/json")
                .content("{\"isActive\":true,\"code\":\"SRS_NEW\",\"version\":\"1.0\",\"name\":\"Topic\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void br03_activeTopicCannotBeUpdated() throws Exception {
        Topic t = topic(TopicStatus.ACTIVE);
        mvc.perform(asAdmin(put("/api/topics/{id}", t.getId())).contentType("application/json")
                .content("{\"name\":\"changed\"}")).andExpect(status().isBadRequest());
    }

    @Test
    void br05_topicWithoutAssessmentCannotActivate() throws Exception {
        Topic t = topic(TopicStatus.DRAFT);
        mvc.perform(asAdmin(patch("/api/topics/{id}/status", t.getId()).param("status", "ACTIVE")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void br06_clonePreservesSourceAndCreatesDraft() throws Exception {
        Topic t = topic(TopicStatus.ACTIVE);
        mvc.perform(asAdmin(post("/api/topics/{id}/clone", t.getId()).param("newVersion", "2.0")))
                .andExpect(status().isOk());
        Topic clone = topics.findAll().stream().filter(x -> "SRS_TOPIC".equals(x.getCode()) && "2.0".equals(x.getVersion()))
                .findFirst().orElseThrow();
        assertThat(clone.getStatus()).isEqualTo(TopicStatus.DRAFT);
        assertThat(clone.getSourceTopic().getId()).isEqualTo(t.getId());
        assertThat(t.getStatus()).isEqualTo(TopicStatus.ACTIVE);
    }

    @Test
    void br14_statusEndpointRejectsEmptyProgram() throws Exception {
        TrainingProgram p = program(ProgramStatus.DRAFT);
        mvc.perform(asAdmin(patch("/api/training-programs/{id}/status", p.getId()).param("status", "ACTIVE")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void br14_updateMustAlsoRejectActivatingEmptyProgram() throws Exception {
        TrainingProgram p = program(ProgramStatus.DRAFT);
        mvc.perform(asAdmin(put("/api/training-programs/{id}", p.getId())).contentType("application/json")
                .content("{\"status\":\"ACTIVE\",\"rowVersion\":" + p.getRowVersion() + "}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void br13_activeProgramIsReadOnly() throws Exception {
        TrainingProgram p = program(ProgramStatus.ACTIVE);
        mvc.perform(asAdmin(put("/api/training-programs/{id}", p.getId())).contentType("application/json")
                .content("{\"name\":\"changed\",\"rowVersion\":" + p.getRowVersion() + "}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void br16_staleProgramVersionIsRejected() throws Exception {
        TrainingProgram p = program(ProgramStatus.DRAFT);
        mvc.perform(asAdmin(put("/api/training-programs/{id}", p.getId())).contentType("application/json")
                .content("{\"name\":\"changed\",\"rowVersion\":999}"))
                .andExpect(status().isConflict());
    }

    @Test
    void br23_draftClassCannotCompleteDirectly() throws Exception {
        TrainingClass c = trainingClass(ClassStatus.DRAFT);
        mvc.perform(asAdmin(patch("/api/training-classes/{id}/status", c.getId()).param("status", "COMPLETED")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void br24_ongoingClassCannotBeDeleted() throws Exception {
        TrainingClass c = trainingClass(ClassStatus.ONGOING);
        mvc.perform(asAdmin(delete("/api/training-classes/{id}", c.getId())))
                .andExpect(status().isBadRequest());
    }

    @Test
    void br29_passedEnrollmentCannotChangeStatus() throws Exception {
        TrainingClass c = trainingClass(ClassStatus.ONGOING);
        Enrollment e = enrollments.saveAndFlush(Enrollment.builder().trainingClass(c).traineeId(900003L)
                .status(EnrollmentStatus.PASSED).enrolledDate(LocalDate.now()).build());
        mvc.perform(asAdmin(patch("/api/enrollment/{id}/status", e.getId())).contentType("application/json")
                .content("{\"status\":\"ACTIVE\"}")).andExpect(status().isBadRequest());
    }

    @ParameterizedTest
    @ValueSource(strings = {"PASSED", "FAILED", "TRANSFERRED"})
    void br29_terminalEnrollmentCannotBeReopenedViaPut(String terminal) throws Exception {
        TrainingClass c = trainingClass(ClassStatus.ONGOING);
        Enrollment e = enrollments.saveAndFlush(Enrollment.builder().trainingClass(c).traineeId(900003L)
                .status(EnrollmentStatus.valueOf(terminal)).enrolledDate(LocalDate.now()).build());
        mvc.perform(asAdmin(put("/api/enrollment/{id}", e.getId())).contentType("application/json")
                .content("{\"status\":\"ACTIVE\"}")).andExpect(status().isBadRequest());
    }

    @ParameterizedTest
    @ValueSource(strings = {"summary", "class-analytics", "curriculum-analytics", "trainee-analytics", "alerts-and-upcoming"})
    void uc40_traineeWithoutDashboardAccessIsForbidden(String endpoint) throws Exception {
        mvc.perform(withoutPermissions(get("/api/course-dashboard/" + endpoint)))
                .andExpect(status().isForbidden());
    }

    @Test
    void uc25_traineeCannotReadAnotherTraineesHistory() throws Exception {
        TrainingClass c = trainingClass(ClassStatus.ONGOING);
        enrollments.saveAndFlush(Enrollment.builder().trainingClass(c).traineeId(900003L).traineeName("Other trainee")
                .status(EnrollmentStatus.ACTIVE).enrolledDate(LocalDate.now()).build());
        mvc.perform(withoutPermissions(get("/api/training-classes/by-trainee/900003")))
                .andExpect(status().isForbidden());
    }

    @Test
    void uc25_myEnrollmentsEndpointExists() throws Exception {
        mvc.perform(asAdmin(get("/api/me/enrollments"))).andExpect(status().isOk());
    }

    @Test
    void uc40_attendanceRateRespectsBrandFilter() {
        TrainingClass c = trainingClass(ClassStatus.ONGOING);
        Enrollment e = enrollments.saveAndFlush(Enrollment.builder().trainingClass(c).traineeId(900003L)
                .status(EnrollmentStatus.ACTIVE).enrolledDate(LocalDate.now()).build());
        attendance.saveAndFlush(Attendance.builder().enrollment(e).attendanceDate(LocalDate.now())
                .sectionNo(1).status(AttendanceStatus.PRESENT).build());
        AcademyBrand unrelated = brands.saveAndFlush(AcademyBrand.builder().code("SRS_EMPTY").name("Empty brand").build());
        var filtered = dashboard.getSummary(unrelated.getId(), null, null);
        assertThat(filtered.getTotalClasses()).isZero();
        assertThat(filtered.getAttendanceRate()).isZero();
    }

    @Test
    void br31_unassignedStaffCannotViewClass() throws Exception {
        TrainingClass c = trainingClass(ClassStatus.ONGOING);
        mvc.perform(withoutPermissions(get("/api/training-classes/{id}", c.getId())))
                .andExpect(status().isForbidden());
    }

    @ParameterizedTest
    @ValueSource(strings = {"calendars", "milestones", "activities"})
    void uc19_29_30_classViewsWork(String child) throws Exception {
        TrainingClass c = trainingClass(ClassStatus.ONGOING);
        mvc.perform(asAdmin(get("/api/training-classes/{id}/" + child, c.getId())))
                .andExpect(status().isOk());
    }

    @Test
    void uc31_personalScheduleAcceptsValidDateRange() throws Exception {
        mvc.perform(asAdmin(get("/api/me/schedule").param("from", "2026-12-01").param("to", "2026-12-31")))
                .andExpect(status().isOk());
    }

    @Test
    void uc32_attendanceRequiresActiveCalendar() throws Exception {
        TrainingClass c = trainingClass(ClassStatus.ONGOING);
        mvc.perform(asAdmin(get("/api/training-classes/{id}/attendance", c.getId())))
                .andExpect(status().isBadRequest());
    }

    @Test
    void br33_closedClassRejectsAttendanceWrites() throws Exception {
        TrainingClass c = trainingClass(ClassStatus.COMPLETED);
        mvc.perform(asAdmin(put("/api/training-classes/{id}/attendance", c.getId()))
                .contentType("application/json").content("[]")).andExpect(status().isBadRequest());
    }

    @ParameterizedTest
    @CsvSource({"-0.1,400", "10.1,400", "0,200", "10,200"})
    void uc34_markEntryValidatesScoreRange(String score, int expectedStatus) throws Exception {
        TrainingClass c = trainingClass(ClassStatus.ONGOING);
        Topic t = topic(TopicStatus.ACTIVE);
        classTopics.saveAndFlush(ClassTopic.builder().trainingClass(c).topic(t).sequenceNo(1).build());
        TopicAssessment assessment = assessments.saveAndFlush(TopicAssessment.builder().topic(t)
                .assessmentType(assessmentTypes.findAll().getFirst()).quantity(1).orderNo(1)
                .weightPercent(new java.math.BigDecimal("100")).build());
        Enrollment e = enrollments.saveAndFlush(Enrollment.builder().trainingClass(c).traineeId(900003L)
                .status(EnrollmentStatus.ACTIVE).enrolledDate(LocalDate.now()).build());
        mvc.perform(asAdmin(put("/api/classes/{classId}/topics/{topicId}/marks", c.getId(), t.getId()))
                .contentType("application/json").content("[{\"enrollmentId\":" + e.getId()
                        + ",\"topicAssessmentId\":" + assessment.getId() + ",\"slotNo\":1,\"score\":" + score + "}]"))
                .andExpect(status().is(expectedStatus));
    }

    @Test
    void uc09_syllabusExportProducesReadableWorkbook() throws Exception {
        Topic t = topic(TopicStatus.DRAFT);
        byte[] bytes = mvc.perform(asAdmin(get("/api/topics/{id}/export-syllabus", t.getId())))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        try (var workbook = org.apache.poi.ss.usermodel.WorkbookFactory.create(new java.io.ByteArrayInputStream(bytes))) {
            assertThat(workbook.getNumberOfSheets()).isPositive();
        }
    }

    @Test
    void uc35_lockEndpointExists() throws Exception {
        TrainingClass c = trainingClass(ClassStatus.ONGOING);
        Topic t = topic(TopicStatus.ACTIVE);
        classTopics.saveAndFlush(ClassTopic.builder().trainingClass(c).topic(t).sequenceNo(1).build());
        mvc.perform(asAdmin(put("/api/classes/{classId}/topics/{topicId}/marks/lock", c.getId(), t.getId())))
                .andExpect(status().isOk());
    }

    @Test
    void uc35_unlockEndpointExists() throws Exception {
        TrainingClass c = trainingClass(ClassStatus.ONGOING);
        Topic t = topic(TopicStatus.ACTIVE);
        classTopics.saveAndFlush(ClassTopic.builder().trainingClass(c).topic(t).sequenceNo(1).build());
        mvc.perform(asAdmin(put("/api/classes/{classId}/topics/{topicId}/marks/unlock", c.getId(), t.getId())))
                .andExpect(status().isOk());
    }

    @Test
    void uc36_enrolledTraineeCanViewUnpublishedMarks() throws Exception {
        TrainingClass c = trainingClass(ClassStatus.ONGOING);
        Topic t = topic(TopicStatus.ACTIVE);
        // Persist the full membership so a missing route cannot be confused with missing domain data.
        classes.flush();
        enrollments.saveAndFlush(Enrollment.builder().trainingClass(c).traineeId(900002L)
                .status(EnrollmentStatus.ACTIVE).enrolledDate(LocalDate.now()).build());
        classTopics.saveAndFlush(ClassTopic.builder().trainingClass(c).topic(t).sequenceNo(1).build());
        mvc.perform(withoutPermissions(get("/api/me/marks/{classId}/topics/{topicId}", c.getId(), t.getId())))
                .andExpect(status().isOk());
    }

    @Autowired ClassTopicRepository classTopics;
}
