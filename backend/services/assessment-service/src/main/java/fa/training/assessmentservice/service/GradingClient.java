package fa.training.assessmentservice.service;

import fa.training.exam.contract.grading.v1.GradeAttemptRequest;
import fa.training.exam.contract.grading.v1.GetAttemptGradeRequest;
import fa.training.exam.contract.grading.v1.GradeAttemptResponse;
import fa.training.exam.contract.grading.v1.ListAssessmentGradesRequest;
import fa.training.exam.contract.grading.v1.ListAssessmentGradesResponse;
import fa.training.exam.contract.grading.v1.SaveManualGradeRequest;

import java.util.Optional;

public interface GradingClient {
    GradeAttemptResponse gradeAttempt(GradeAttemptRequest request);

    ListAssessmentGradesResponse listAssessmentGrades(ListAssessmentGradesRequest request);

    Optional<GradeAttemptResponse> getAttemptGrade(GetAttemptGradeRequest request);

    GradeAttemptResponse saveManualGrade(SaveManualGradeRequest request);
}
