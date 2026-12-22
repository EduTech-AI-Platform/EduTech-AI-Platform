package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.course_manager.dtos.responses.TraineeTrainingHistoryResponse;
import fa.training.courseservice.course_manager.services.training_class.TrainingClassService;
import fa.training.courseservice.init.annotation.ResourceMenu;
import fa.training.courseservice.security.CurrentActor;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequiredArgsConstructor
@ResourceMenu(title = "My Enrollments", group = "Personal", icon = "graduation-cap",
        url = "/my-enrollments", order = 2, permission = "TRAINEE_DASHBOARD_READ")
public class MyEnrollmentController {

    private final TrainingClassService trainingClassService;

    @GetMapping("/api/me/enrollments")
    @PreAuthorize("hasAuthority('TRAINEE_DASHBOARD_READ')")
    public List<TraineeTrainingHistoryResponse> getMyEnrollments(@AuthenticationPrincipal CurrentActor principal) {
        return trainingClassService.getClassesByTrainee(principal.getId());
    }
}
