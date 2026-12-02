package fa.training.userservice.usermanagement.managedtrainee;

import fa.training.userservice.usermanagement.managedtrainee.dto.TeachingClassResponse;
import fa.training.userservice.usermanagement.managedtrainee.enums.ClassStatus;
import fa.training.userservice.usermanagement.rbac.authorization.PermissionAuthorizationService;
import fa.training.userservice.usermanagement.rbac.trainee.TraineeRepository;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ManagedTraineeServiceImplTest {

    @Mock
    private CourseQueryClient courseQueryClient;
    @Mock
    private UserRepository userRepository;
    @Mock
    private TraineeRepository traineeRepository;
    @Mock
    private PermissionAuthorizationService authorization;

    @InjectMocks
    private ManagedTraineeServiceImpl service;

    @Test
    void getMyTeachingClassesDelegatesToCourseQueryClient() {
        TeachingClassResponse expected = TeachingClassResponse.builder()
                .classId(112L)
                .code("HCM26_FR_JAVA_01")
                .status(ClassStatus.ONGOING)
                .traineeCount(15L)
                .build();
        when(courseQueryClient.findTeachingClasses(eq(10L), any(), eq(List.of(ClassStatus.ONGOING))))
                .thenReturn(List.of(expected));

        List<TeachingClassResponse> result = service.getMyTeachingClasses(10L, null);

        verify(authorization).assertPermission(ManagedTraineeConstants.MY_TRAINEE_READ);
        assertThat(result).containsExactly(expected);
    }

    @Test
    void getMyClassTraineesRejectsNonManagingTrainer() {
        when(courseQueryClient.existsManagingAssignment(eq(112L), eq(10L), any())).thenReturn(false);

        assertThatThrownBy(() -> service.getMyClassTrainees(10L, 112L, null, null, null))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void getInstructorTeachingClassesChecksScopeAndDelegates() {
        User instructor = User.builder().id(22L).email("trainer@example.com").build();
        when(userRepository.findById(22L)).thenReturn(java.util.Optional.of(instructor));
        when(courseQueryClient.findTeachingClasses(eq(22L), any(), eq(List.of(ClassStatus.DRAFT))))
                .thenReturn(List.of());

        List<TeachingClassResponse> result = service.getInstructorTeachingClasses(22L, List.of(ClassStatus.DRAFT));

        verify(authorization).assertPermission(ManagedTraineeConstants.INSTRUCTOR_TRAINEE_READ);
        verify(authorization).assertEntityScope(ManagedTraineeConstants.INSTRUCTOR_TRAINEE_READ, instructor);
        assertThat(result).isEmpty();
    }
}
