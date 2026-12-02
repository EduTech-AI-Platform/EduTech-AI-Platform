package fa.training.courseservice;

import fa.training.courseservice.course_manager.entites.AcademyBrand;
import fa.training.courseservice.course_manager.entites.ClassStaff;
import fa.training.courseservice.course_manager.entites.Enrollment;
import fa.training.courseservice.course_manager.entites.StaffRole;
import fa.training.courseservice.course_manager.entites.TechnicalGroup;
import fa.training.courseservice.course_manager.entites.TraineeType;
import fa.training.courseservice.course_manager.entites.TrainingClass;
import fa.training.courseservice.course_manager.entites.TrainingProgram;
import fa.training.courseservice.course_manager.enums.ClassStatus;
import fa.training.courseservice.course_manager.enums.EnrollmentStatus;
import fa.training.courseservice.course_manager.enums.ProgramStatus;
import fa.training.courseservice.course_manager.repositories.AcademyBrandRepository;
import fa.training.courseservice.course_manager.repositories.ClassStaffRepository;
import fa.training.courseservice.course_manager.repositories.EnrollmentRepository;
import fa.training.courseservice.course_manager.repositories.StaffRoleRepository;
import fa.training.courseservice.course_manager.repositories.TechnicalGroupRepository;
import fa.training.courseservice.course_manager.repositories.TraineeTypeRepository;
import fa.training.courseservice.course_manager.repositories.TrainingClassRepository;
import fa.training.courseservice.course_manager.repositories.TrainingProgramRepository;
import fa.training.courseservice.course_manager.services.dashboard.CourseDashboardService;
import fa.training.courseservice.security.CurrentActor;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class CourseServiceIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private TrainingClassRepository trainingClassRepository;

    @Autowired
    private TrainingProgramRepository trainingProgramRepository;

    @Autowired
    private AcademyBrandRepository academyBrandRepository;

    @Autowired
    private TraineeTypeRepository traineeTypeRepository;

    @Autowired
    private TechnicalGroupRepository technicalGroupRepository;

    @Autowired
    private StaffRoleRepository staffRoleRepository;

    @Autowired
    private ClassStaffRepository classStaffRepository;

    @Autowired
    private EnrollmentRepository enrollmentRepository;

    @Autowired
    private CourseDashboardService courseDashboardService;

    @Test
    void contextLoadsAndInternalEndpointsWork() throws Exception {
        AcademyBrand brand = academyBrandRepository.findAll().stream().findFirst()
                .orElseGet(() -> academyBrandRepository.save(AcademyBrand.builder().code("HCM").name("Ho Chi Minh").build()));
        TraineeType traineeType = traineeTypeRepository.findAll().stream().findFirst()
                .orElseGet(() -> traineeTypeRepository.save(TraineeType.builder().code("FR").name("Fresher").build()));
        TechnicalGroup techGroup = technicalGroupRepository.findAll().stream().findFirst()
                .orElseGet(() -> technicalGroupRepository.save(TechnicalGroup.builder().code("JAVA").name("Java").build()));
        TrainingProgram program = trainingProgramRepository.save(TrainingProgram.builder()
                .code("JAVA_TEST_01")
                .name("Java Test Program")
                .version("1.0")
                .technicalGroup(techGroup)
                .status(ProgramStatus.ACTIVE)
                .build());
        TrainingClass tc = trainingClassRepository.save(TrainingClass.builder()
                .code("HCM_TEST_01")
                .name("Java Test Class")
                .program(program)
                .academyBrand(brand)
                .traineeType(traineeType)
                .departmentId(10L)
                .departmentName("FTOWN-1")
                .status(ClassStatus.ONGOING)
                .expectedStartDate(LocalDate.of(2026, 5, 1))
                .expectedEndDate(LocalDate.of(2026, 8, 1))
                .build());

        StaffRole trainerRole = staffRoleRepository.findByCode(StaffRole.TRAINER)
                .orElseGet(() -> staffRoleRepository.save(StaffRole.builder().code(StaffRole.TRAINER).name("Trainer").build()));
        classStaffRepository.save(ClassStaff.builder()
                .trainingClass(tc)
                .userId(99L)
                .userCode("TRN99")
                .userFullName("Trainer 99")
                .userEmail("trn99@example.com")
                .role(trainerRole)
                .build());

        enrollmentRepository.save(Enrollment.builder()
                .trainingClass(tc)
                .traineeId(501L)
                .traineeCode("TR501")
                .traineeName("Nguyen Van A")
                .traineeEmail("nva@example.com")
                .traineeAccount("anv")
                .status(EnrollmentStatus.ACTIVE)
                .enrolledDate(LocalDate.of(2026, 5, 1))
                .build());

        // Internal endpoints require X-Internal-Token matching app.internal.token
        mockMvc.perform(get("/api/internal/managed-trainees/managing-check")
                        .header("X-Internal-Token", "test-internal-token")
                        .param("classId", tc.getId().toString())
                        .param("userId", "99")
                        .param("roleCodes", "TRAINER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").value(true));

        mockMvc.perform(get("/api/internal/managed-trainees/departments/10/class-count")
                        .header("X-Internal-Token", "test-internal-token"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").value(1));

        mockMvc.perform(get("/api/internal/managed-trainees/classes/{classId}/trainees", tc.getId())
                        .header("X-Internal-Token", "test-internal-token"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].traineeCode").value("TR501"));

        mockMvc.perform(get("/api/internal/managed-trainees/trainees/501/engagement")
                        .header("X-Internal-Token", "test-internal-token"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeEnrollmentCount").value(1));
    }

    @Test
    void dashboardSummaryWorksWithAuthenticatedActor() {
        CurrentActor actor = new CurrentActor(
                1L,
                1L,
                Set.of("ADMIN"),
                () -> Set.of("COURSE_DASHBOARD_READ"),
                "admin@example.com",
                "Admin"
        );
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(actor, null, List.of(new SimpleGrantedAuthority("ROLE_ADMIN")))
        );
        try {
            var overview = courseDashboardService.getSummary(null, null, null);
            assertThat(overview).isNotNull();
        } finally {
            SecurityContextHolder.clearContext();
        }
    }
}
