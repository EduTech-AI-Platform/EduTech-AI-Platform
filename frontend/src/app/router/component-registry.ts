import PolicyRuleSettingsPage from "@/features/testmanagement/pages/exam-policy/PolicyRuleSettingsPage";
import { InterviewPolicyEditorPage, InterviewPolicyListPage, LegacyPolicyRedirect } from "@/features/testmanagement/pages/exam-policy/PolicyContextPages";
import ReceivedReviewResultsPage from "@/features/testmanagement/pages/peer-review/ReceivedReviewResultsPage";
import AssessmentDashboardPage from "@/features/testmanagement/pages/dashboard/AssessmentDashboardPage";
import InterviewDashboardPage from "@/features/interview/pages/InterviewDashboardPage";
import InterviewManagementPage from "@/features/testmanagement/pages/interview/InterviewManagementPage";
import InterviewScheduleCreatePage from "@/features/testmanagement/pages/interview/InterviewScheduleCreatePage";
import InterviewSettingsPage from "@/features/testmanagement/pages/interview/InterviewSettingsPage";
import InterviewEmailTemplateListPage from "@/features/testmanagement/pages/interview/InterviewEmailTemplateListPage";
import InterviewEmailTemplateDetailPage from "@/features/testmanagement/pages/interview/InterviewEmailTemplateDetailPage";
import InterviewEmailTemplateEditorPage from "@/features/testmanagement/pages/interview/InterviewEmailTemplateEditorPage";
import GuestInterviewJoinPage from "@/features/testmanagement/pages/interview/GuestInterviewJoinPage";
import InterviewTemplateListPage from "@/features/testmanagement/pages/interview-template/InterviewTemplateListPage";
import InterviewTemplateFormPage from "@/features/testmanagement/pages/interview-template/InterviewTemplateFormPage";
import QuestionRubricPreviewPage from "@/features/testmanagement/pages/question-rubric/QuestionRubricPreviewPage";
import RubricManagementPreviewPage from "@/features/testmanagement/pages/rubric-management/RubricManagementPreviewPage";
import InterviewReportPage from "@/features/interview/pages/InterviewReportPage";
import CandidateResultPage from "@/features/interview/pages/CandidateResultPage";
import InterviewResultsPage from "@/features/interview/pages/InterviewResultsPage";
import PendingReviewsPage from "@/features/interview/pages/PendingReviewsPage";
import { ClassActivityListPage } from "@/features/coursemanagement/pages/class-activity/ClassActivityListPage";
import UserReportPage from "@/features/usermanagement/pages/user-report/UserReportPage";
import DepartmentDashboardPage from "@/features/usermanagement/pages/department-dashboard/DepartmentDashboardPage";
import ReferenceCatalogsPage from "@/features/usermanagement/pages/reference-catalogs/ReferenceCatalogsPage";
import SubmittedDemoWorksPage from "@/features/testmanagement/pages/peer-review/SubmittedDemoWorksPage";
import InstructorReviewsPage from "@/features/testmanagement/pages/peer-review/InstructorReviewsPage";
import { LogoutPage } from "@/app/pages/auth/LogoutPage";
import { OAuth2RedirectPage } from "@/app/pages/auth/OAuth2RedirectPage";
import ForgotPasswordPage from "@/app/pages/auth/ForgotPasswordPage";
import SetPasswordPage from "@/app/pages/auth/SetPasswordPage";
import InitialPasswordRedirectPage from "@/features/usermanagement/pages/account-setup/InitialPasswordRedirectPage";
import { LoginPage } from "@/app/pages/auth/LoginPage";
import NotFoundPage from "@/app/pages/error/NotFoundPage";
import { Unauthorized } from "@/app/pages/error/Unauthorized";
import { Dashboard } from "@/app/pages/dashboard";
import ProfilePage from "@/features/usermanagement/pages/profile/ProfilePage";
import TopicMarkGradebookDemoPage from "@/features/testmanagement/pages/topic-mark-gradebook/TopicMarkGradebookPage";
import TopicMarkPage from "@/features/coursemanagement/pages/topic-mark/TopicMarkPage";
import { LegacyTopicMarkRedirect } from "@/features/coursemanagement/pages/topic-mark/LegacyTopicMarkRedirect";
import ReviewDetailPage from "@/features/testmanagement/pages/peer-review/ReviewDetailPage";
import AssignedReviewsPage from "@/features/testmanagement/pages/peer-review/AssignedReviewsPage";
import PeerReviewAssignmentsPage from "@/features/testmanagement/pages/peer-review/PeerReviewAssignmentsPage";
import AssessmentTakingPage from "@/features/testmanagement/pages/assessment/AssessmentTakingPage";
import AttemptTakePage from "@/features/testmanagement/pages/attempt/AttemptTakePage";
import CandidateLinkPage from "@/features/testmanagement/pages/candidates/CandidateLinkPage";
import {
  AttemptsParentRedirect,
  LegacyAttemptRedirect,
  LegacyLinkRedirect,
} from "@/features/testmanagement/pages/candidates/LegacyRedirects";
import AttemptGradingPage from "@/features/testmanagement/pages/attempt-grading/AttemptGradingPage";
import AttemptRubricGradingRedirect from "@/features/testmanagement/pages/attempt-grading/AttemptRubricGradingRedirect";
import CandidateAssessmentHubPage from "@/features/testmanagement/pages/candidates/CandidateAssessmentHubPage";
import CandidateAssessmentsPage from "@/features/testmanagement/pages/candidates/CandidateAssessmentsPage";
import CandidateGroupListPage from "@/features/testmanagement/pages/candidate-group/CandidateGroupListPage";
import CandidateGroupDetailPage from "@/features/testmanagement/pages/candidate-group/CandidateGroupDetailPage";
import CandidateMemberPage from "@/features/testmanagement/pages/candidates/CandidateMemberPage";
import MyAssessmentsPage from "@/features/testmanagement/pages/my-assessments/MyAssessmentsPage";
import AssessmentListPage from "@/features/testmanagement/pages/assessment/AssessmentListPage";
import AssessmentCreatePage from "@/features/testmanagement/pages/assessment/AssessmentCreatePage";
import AssessmentDetailPage from "@/features/testmanagement/pages/assessment/AssessmentDetailPage";
import AssessmentEditPage from "@/features/testmanagement/pages/assessment/AssessmentEditPage";
import MonitoringConfigCreatePage from "@/features/testmanagement/pages/monitoring-config/MonitoringConfigCreatePage";
import MonitoringAssessmentListPage from "@/features/testmanagement/pages/monitoring-config/MonitoringAssessmentListPage";
import MonitoringParticipantsPage from "@/features/testmanagement/pages/monitoring/MonitoringParticipantsPage";
import MonitoringAssessmentReportPage from "@/features/testmanagement/pages/monitoring/MonitoringAssessmentReportPage";
import MonitoringParticipantDetailsPage from "@/features/testmanagement/pages/monitoring/MonitoringParticipantDetailsPage";
import TeacherMonitoringDashboardPage from "@/features/testmanagement/pages/monitoring/TeacherMonitoringDashboardPage";
import LiveMonitoringPage from "@/features/testmanagement/pages/monitoring/LiveMonitoringPage";
import ExamPolicyListPage from "@/features/testmanagement/pages/exam-policy/ExamPolicyListPage";
import ExamPolicyEditorPage from "@/features/testmanagement/pages/exam-policy/ExamPolicyEditorPage";
import QuestionTagGroupsPage from "@/features/testmanagement/pages/question-catalog/QuestionTagGroupsPage";
import QuestionTagsPage from "@/features/testmanagement/pages/question-catalog/QuestionTagsPage";
import QuestionBanksPage, { EssayQuestionBanksPage, QuestionBanksPreviewPage } from "@/features/testmanagement/pages/question-catalog/QuestionBanksPage";
import CodingProblemsPage from "@/features/testmanagement/pages/question-catalog/CodingProblemsPage";
import CodingProblemReviewPage from "@/features/testmanagement/pages/question-catalog/CodingProblemReviewPage";
import CodingQuestionBankCreatePage from "@/features/testmanagement/pages/question-catalog/CodingQuestionBankCreatePage";
import CodingQuestionBankDetailPage from "@/features/testmanagement/pages/question-catalog/CodingQuestionBankDetailPage";
import EssayQuestionFormPage from "@/features/testmanagement/pages/question-catalog/EssayQuestionFormPage";
import EssayQuestionImportPage from "@/features/testmanagement/pages/question-catalog/EssayQuestionImportPage";
import EssayQuestionBankFormPage from "@/features/testmanagement/pages/question-catalog/EssayQuestionBankFormPage";
import EssayQuestionBankDetailPage from "@/features/testmanagement/pages/question-catalog/EssayQuestionBankDetailPage";
import QuestionCatalogPreviewPage from "@/features/testmanagement/pages/question-catalog/QuestionCatalogPreviewPage";
import { CourseDashboardPage } from "@/features/coursemanagement/pages/dashboard/CourseDashboardPage";
import { TrainingClassListPage } from "@/features/coursemanagement/pages/training-class/TrainingClassListPage";
import { TrainingClassDetailPage } from "@/features/coursemanagement/pages/training-class/TrainingClassDetailPage";
import { CalendarDetailPage } from "@/features/coursemanagement/pages/calendar/CalendarDetailPage";
import { CalendarAdjustPage } from "@/features/coursemanagement/pages/calendar/CalendarAdjustPage";
import { ClassCalendarsListPage } from "@/features/coursemanagement/pages/calendar/ClassCalendarsListPage";
import { StudentSchedulePage } from "@/features/coursemanagement/pages/student-schedule/StudentSchedulePage";
import { StudentAttendancePage } from "@/features/coursemanagement/pages/student-attendance/StudentAttendancePage";
import { LegacyCalendarRedirect } from "@/features/coursemanagement/pages/student-schedule/LegacyCalendarRedirect";
import { StudentAreaRedirect } from "@/features/coursemanagement/pages/student-schedule/StudentAreaRedirect";
import { SlotPatternListPage } from "@/features/coursemanagement/pages/slot-pattern/SlotPatternListPage";
import { HolidayListPage } from "@/features/coursemanagement/pages/holiday/HolidayListPage";
import { TraineeListPage } from "@/features/usermanagement/pages/trainee/TraineeListPage";
import { TraineeDetailPage } from "@/features/usermanagement/pages/trainee/TraineeDetailPage";
import RoleAssignmentsPage from "@/features/usermanagement/pages/role-assignments/RoleAssignmentsPage";
import LocationDepartmentPage from "@/features/usermanagement/pages/location-department/LocationDepartmentPage";
import DepartmentUsersPage from "@/features/usermanagement/pages/department-users/DepartmentUsersPage";
import MyTraineesPage from "@/features/usermanagement/pages/managed-trainee/MyTraineesPage";
import InstructorTraineesPage from "@/features/usermanagement/pages/managed-trainee/InstructorTraineesPage";
import StudentLandingPage from "@/app/pages/role-home/student/StudentLandingPage";
import OnlineCourseCatalogPage from "@/features/coursemanagement/pages/online-course/OnlineCourseCatalogPage";
import OnlineCourseDetailPage from "@/features/coursemanagement/pages/online-course/OnlineCourseDetailPage";
import LessonPlayerPage from "@/features/coursemanagement/pages/online-course/LessonPlayerPage";
import OnlineCourseStudioListPage from "@/features/coursemanagement/pages/online-course-studio/OnlineCourseStudioListPage";
import OnlineCourseBuilderPage from "@/features/coursemanagement/pages/online-course-studio/OnlineCourseBuilderPage";
import CourseCategoriesPage from "@/features/coursemanagement/pages/online-course-studio/CourseCategoriesPage";
import AiCourseSyllabusPage from "@/features/coursemanagement/pages/online-course-studio/AiCourseSyllabusPage";
import AiKeysManagerPage from "@/features/coursemanagement/pages/online-course-studio/AiKeysManagerPage";
import AiSlideStudioPage from "@/features/coursemanagement/pages/online-course-studio/AiSlideStudioPage";
import AiVideoStudioPage from "@/features/coursemanagement/pages/online-course-studio/AiVideoStudioPage";
import MyCertificatesPage from "@/features/coursemanagement/pages/certificate/MyCertificatesPage";
import StudioCertificatesPage from "@/features/coursemanagement/pages/certificate/StudioCertificatesPage";
import CertificateVerifyPage from "@/features/coursemanagement/pages/certificate/CertificateVerifyPage";
import TeacherLandingPage from "@/app/pages/role-home/teacher/TeacherLandingPage";
import UserImportPage from "@/features/usermanagement/pages/user/UserImportPage";
import CvBatchPage from "@/features/recruitment/pages/CvBatchPage";
import PasswordPolicyPage from "@/features/usermanagement/pages/password-policy/PasswordPolicyPage";
import PaymentSuccessPage from "@/features/usermanagement/pages/payment/PaymentSuccessPage";
import PaymentFailPage from "@/features/usermanagement/pages/payment/PaymentFailPage";
import SecurityAlertsManagementPage from "@/app/pages/dashboard/SecurityAlertsManagementPage";
import ForumListPage from "@/features/forum/pages/ForumListPage";
import ForumCreateQuestionPage from "@/features/forum/pages/ForumCreateQuestionPage";
import ForumDetailPage from "@/features/forum/pages/ForumDetailPage";
import TestingStudioPage from "@/features/testing-studio/pages/TestingStudioPage";
import LearningAssistantPage from "@/features/learningassistant/pages/LearningAssistantPage";
import AdminSkillMappingPage from "@/features/learningassistant/pages/AdminSkillMappingPage";
import InterviewQuestionsPage from "@/features/testmanagement/pages/interview-questions/InterviewQuestionsPage";
import AuditCoursePage from "@/features/testmanagement/pages/audit-course/AuditCoursePage";
import { usesQuestionCatalogTheme, withQuestionCatalogTheme } from "@/features/testmanagement/components/QuestionCatalogTheme";
import { Navigate } from "react-router-dom";
import { createElement, type ComponentType } from "react";
import { buildEntityRoutes } from "./build-router";
import {
  INSTRUCTOR_DASHBOARD_PERMISSION,
  TRAINEE_DASHBOARD_PERMISSION,
} from "@/shared/utils/rbac.utils";

export interface RouteConfig {
  path: string;
  // Route components have different prop types; the router mounts them without injected props.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: ComponentType<any>;
  requiredPermission?: string;
  requiredPermissions?: string[];
  requireAll?: boolean;
  isPublic?: boolean;
  layout?: "standalone";
  isModuleDriven?: boolean;
}

const QuestionsRedirect: ComponentType = () =>
  createElement(Navigate, { to: "/question-banks", replace: true });

const routeDefinitions: RouteConfig[] = [
  { path: "/interview-dashboard", component: InterviewDashboardPage, requiredPermission: "INTERVIEW_READ" },
  { path: "/interviews", component: InterviewManagementPage, requiredPermission: "INTERVIEW_READ" },
  { path: "/interviews/create", component: InterviewScheduleCreatePage, requiredPermission: "INTERVIEW_CREATE" },
  { path: "/interviews/schedules/:scheduleId", component: InterviewManagementPage, requiredPermission: "INTERVIEW_READ" },
  { path: "/interview-settings", component: InterviewSettingsPage, requiredPermission: "INTERVIEW_READ" },
  { path: "/interview-email-templates", component: InterviewEmailTemplateListPage, requiredPermission: "INTERVIEW_CREATE" },
  { path: "/interview-email-templates/create", component: InterviewEmailTemplateEditorPage, requiredPermission: "INTERVIEW_CREATE" },
  { path: "/interview-email-templates/:variant/:version", component: InterviewEmailTemplateDetailPage, requiredPermission: "INTERVIEW_CREATE" },
  { path: "/interview-email-templates/:variant/:version/edit", component: InterviewEmailTemplateEditorPage, requiredPermission: "INTERVIEW_CREATE" },
  { path: "/interview/guest", component: GuestInterviewJoinPage, isPublic: true },
  { path: "/interview/result", component: CandidateResultPage, isPublic: true },
  { path: "/interview-templates", component: InterviewTemplateListPage, requiredPermission: "INTERVIEW_READ" },
  { path: "/interview-templates/create", component: InterviewTemplateFormPage, requiredPermission: "INTERVIEW_CREATE" },
  { path: "/interview-templates/:id", component: InterviewTemplateFormPage, requiredPermission: "INTERVIEW_READ" },
  { path: "/interview-templates/:id/edit", component: InterviewTemplateFormPage, requiredPermission: "INTERVIEW_CREATE" },
  { path: "/peer-reviews/results/:submissionId", component: ReceivedReviewResultsPage, layout: "standalone" },
  { path: "/question-rubrics", component: QuestionRubricPreviewPage },
  { path: "/question-rubrics/create", component: QuestionRubricPreviewPage },
  { path: "/question-rubrics/:questionId/edit", component: QuestionRubricPreviewPage },
  { path: "/preview/question-rubrics", component: QuestionRubricPreviewPage, isPublic: true },
  { path: "/preview/question-rubrics/create", component: QuestionRubricPreviewPage, isPublic: true },
  { path: "/preview/question-rubrics/:questionId/edit", component: QuestionRubricPreviewPage, isPublic: true },
  { path: "/interviews/review", component: PendingReviewsPage, requiredPermission: "INTERVIEW_READ" },
  { path: "/interviews/:interviewId/report", component: InterviewReportPage, requiredPermission: "INTERVIEW_READ" },
  { path: "/interview-reports", component: InterviewResultsPage, requiredPermission: "INTERVIEW_READ" },
  { path: "/rubrics", component: RubricManagementPreviewPage, requiredPermission: "ASSESSMENT_READ" },
  { path: "/rubrics/create", component: RubricManagementPreviewPage, requiredPermission: "ASSESSMENT_CREATE" },
  { path: "/rubrics/:rubricId", component: RubricManagementPreviewPage, requiredPermission: "ASSESSMENT_READ" },
  { path: "/rubrics/:rubricId/edit", component: RubricManagementPreviewPage, requiredPermission: "ASSESSMENT_UPDATE" },
  { path: "/preview/rubrics", component: RubricManagementPreviewPage, isPublic: true },
  { path: "/preview/rubrics/create", component: RubricManagementPreviewPage, isPublic: true },
  { path: "/preview/rubrics/:rubricId", component: RubricManagementPreviewPage, isPublic: true },
  { path: "/preview/rubrics/:rubricId/edit", component: RubricManagementPreviewPage, isPublic: true },
  { path: "/user-reports", component: UserReportPage, requiredPermissions: ["USER_REPORT_READ", "USER_READ"], requireAll: true, isModuleDriven: true },
  { path: "/department-dashboard", component: DepartmentDashboardPage, requiredPermission: "USER_READ", isModuleDriven: true },
  { path: "/reference-catalogs", component: ReferenceCatalogsPage, requiredPermission: "USER_READ", isModuleDriven: true },
  ...(import.meta.env.DEV ? [
    { path: "/peer-reviews/submitted-works", component: SubmittedDemoWorksPage, requiredPermission: import.meta.env.DEV ? undefined : "REVIEW_MODERATE" },
    { path: "/preview/submitted-works", component: SubmittedDemoWorksPage, requiredPermission: import.meta.env.DEV ? undefined : "REVIEW_MODERATE" },
  ] : []),
  { path: "/course-dashboard", component: CourseDashboardPage, isModuleDriven: true },
  { path: "/course-categories", component: CourseCategoriesPage, isModuleDriven: true },
  { path: "/classes", component: TrainingClassListPage, requiredPermission: "TRAINING_CLASS_READ", isModuleDriven: true },
  { path: "/classes/:id/detail", component: TrainingClassDetailPage, requiredPermission: "TRAINING_CLASS_READ" },
  { path: "/classes/:classId/topic-marks", component: LegacyTopicMarkRedirect, requiredPermission: "TRAINING_CLASS_READ" },
  { path: "/classes/:classId/topic-marks/:topicId", component: LegacyTopicMarkRedirect, requiredPermission: "TRAINING_CLASS_READ" },
  { path: "/classes/:classId/calendars/:versionId", component: CalendarDetailPage, requiredPermission: "TRAINING_CLASS_READ" },
  { path: "/classes/:classId/calendars/:versionId/adjust", component: CalendarAdjustPage, requiredPermission: "TRAINING_CLASS_READ" },
  { path: "/calendars", component: ClassCalendarsListPage, requiredPermission: "CALENDAR_READ", isModuleDriven: true },
  { path: "/my-calendar", component: StudentSchedulePage, requiredPermission: "SCHEDULE_READ_SELF" },
  { path: "/my-attendance", component: StudentAttendancePage },
  { path: "/students/calendars", component: LegacyCalendarRedirect, requiredPermission: "SCHEDULE_READ_SELF" },
  { path: "/slot-patterns", component: SlotPatternListPage, requiredPermission: "SLOT_PATTERN_READ", isModuleDriven: true },
  { path: "/slot-pattern", component: () => createElement(Navigate, { to: "/slot-patterns", replace: true }) },
  { path: "/holidays", component: HolidayListPage, requiredPermission: "HOLIDAY_READ", isModuleDriven: true },
  { path: "/holiday", component: () => createElement(Navigate, { to: "/holidays", replace: true }) },
  { path: "/academy-brands", component: () => createElement(Navigate, { to: "/academy-brand", replace: true }) },
  { path: "/trainees", component: TraineeListPage },
  { path: "/trainees/:id", component: TraineeDetailPage },
  { path: "/trainees/:id/detail", component: TraineeDetailPage },
  { path: "/dashboard", component: Dashboard, isModuleDriven: true },
  { path: "/profile", component: ProfilePage },
  { path: "/users/import", component: UserImportPage, requiredPermission: "USER_IMPORT" },
  { path: "/cv-scan", component: CvBatchPage, requiredPermission: "CV_SCAN_READ", isModuleDriven: true },
  { path: "/user-role-assignments", component: RoleAssignmentsPage, requiredPermission: "USER_ASSIGN_ROLE", isModuleDriven: true },
  {
    path: "/location-department",
    component: LocationDepartmentPage,
    requiredPermission: "DEPARTMENT_READ",
    isModuleDriven: true,
  },
  {
    path: "/department-users",
    component: DepartmentUsersPage,
    requiredPermission: "DEPARTMENT_READ",
    isModuleDriven: true,
  },
  { path: "/my-trainees", component: MyTraineesPage, requiredPermission: "MY_TRAINEE_READ", isModuleDriven: true },
  {
    path: "/instructor-trainees",
    component: InstructorTraineesPage,
    requiredPermission: "INSTRUCTOR_TRAINEE_READ",
    isModuleDriven: true,
  },
  {
    path: "/departments",
    component: LocationDepartmentPage,
    requiredPermission: "DEPARTMENT_READ",
    isModuleDriven: true,
  },
  {
    path: "/locations",
    component: LocationDepartmentPage,
    requiredPermission: "LOCATION_READ",
    isModuleDriven: true,
  },
  {
    path: "/topic-marks/gradebook-demo",
    component: TopicMarkGradebookDemoPage,
    requiredPermission: "STUDENT_SCORE_READ",
    isModuleDriven: true,
  },
  { path: "/peer-reviews/instructor/:assignmentId", component: InstructorReviewsPage, requiredPermission: import.meta.env.DEV ? undefined : "REVIEW_MODERATE" },
  { path: "/peer-reviews/instructor", component: InstructorReviewsPage, requiredPermission: import.meta.env.DEV ? undefined : "REVIEW_MODERATE" },
  { path: "/assessment/:id", component: AssessmentTakingPage, layout: "standalone", requiredPermission: "ASSESSMENT_READ" },
  {
    path: "/topic-marks",
    component: TopicMarkPage,
    requiredPermission: "STUDENT_SCORE_READ",
    isModuleDriven: true,
  },
  { path: "/peer-reviews/my-assignments/:assignmentId", component: ReviewDetailPage, layout: "standalone" },
  { path: "/peer-reviews/my-assignments", component: AssignedReviewsPage, layout: "standalone" },
  { path: "/peer-reviews/assignments", component: PeerReviewAssignmentsPage },
  {
    path: "/take/:assessmentId",
    component: AttemptTakePage,
    layout: "standalone",
    requiredPermission: "ASSESSMENT_TAKE",
  },
  {
    path: "/candidate-groups",
    component: CandidateGroupListPage,
    requiredPermission: "ASSESSMENT_READ",
  },
  {
    path: "/candidate-groups/:id",
    component: CandidateGroupDetailPage,
    requiredPermission: "ASSESSMENT_READ",
  },
  {
    path: "/assessments",
    component: AssessmentListPage,
    requiredPermission: "ASSESSMENT_READ",
    isModuleDriven: true,
  },
  {
    path: "/assessments/create",
    component: AssessmentCreatePage,
    requiredPermission: "ASSESSMENT_CREATE",
  },
  {
    path: "/assessments/:id",
    component: AssessmentDetailPage,
    requiredPermission: "ASSESSMENT_READ",
  },
  {
    path: "/assessments/:id/edit",
    component: AssessmentEditPage,
    requiredPermission: "ASSESSMENT_UPDATE",
  },
  {
    path: "/student",
    component: StudentLandingPage,
    requiredPermission: TRAINEE_DASHBOARD_PERMISSION,
  },
  { path: "/courses", component: OnlineCourseCatalogPage },
  { path: "/courses/:courseId", component: OnlineCourseDetailPage },
  { path: "/courses/:courseId/learn", component: LessonPlayerPage, layout: "standalone" },
  { path: "/courses/:courseId/learn/:lessonId", component: LessonPlayerPage, layout: "standalone" },
  { path: "/manage-courses", component: OnlineCourseStudioListPage },
  { path: "/manage-courses/ai-syllabus", component: AiCourseSyllabusPage },
  { path: "/manage-courses/:courseId/ai-syllabus", component: AiCourseSyllabusPage },
  { path: "/manage-courses/:courseId", component: OnlineCourseBuilderPage },
  { path: "/ai-video-studio", component: AiVideoStudioPage },
  { path: "/ai-slide-studio", component: AiSlideStudioPage },
  { path: "/ai-keys", component: AiKeysManagerPage },
  {
    path: "/certificates",
    component: MyCertificatesPage,
    requiredPermission: "CERTIFICATE_READ_SELF",
    isModuleDriven: true,
  },
  {
    path: "/manage-certificates",
    component: StudioCertificatesPage,
    requiredPermission: "CERTIFICATE_READ",
    isModuleDriven: true,
  },
  { path: "/certificates/verify", component: CertificateVerifyPage, isPublic: true },
  { path: "/certificates/verify/:certificateCode", component: CertificateVerifyPage, isPublic: true },
  {
    path: "/teacher",
    component: TeacherLandingPage,
    requiredPermission: INSTRUCTOR_DASHBOARD_PERMISSION,
  },
  { path: "/assessment-dashboard", component: AssessmentDashboardPage, requiredPermission: "ASSESSMENT_READ" },
  { path: "/quiz-policies", component: ExamPolicyListPage, requiredPermission: "ASSESSMENT_READ" },
  { path: "/quiz-policies/create", component: ExamPolicyEditorPage, requiredPermission: "ASSESSMENT_CREATE" },
  { path: "/quiz-policies/:id", component: ExamPolicyEditorPage, requiredPermission: "ASSESSMENT_READ" },
  { path: "/interview-policies", component: InterviewPolicyListPage, requiredPermission: "ASSESSMENT_READ" },
  { path: "/interview-policies/create", component: InterviewPolicyEditorPage, requiredPermission: "ASSESSMENT_CREATE" },
  { path: "/interview-policies/:id", component: InterviewPolicyEditorPage, requiredPermission: "ASSESSMENT_READ" },
  { path: "/policy-settings/rules", component: PolicyRuleSettingsPage, requiredPermission: "ASSESSMENT_UPDATE" },
  { path: "/exam-policies", component: LegacyPolicyRedirect, requiredPermission: "ASSESSMENT_READ" },
  { path: "/exam-policies/create", component: LegacyPolicyRedirect, requiredPermission: "ASSESSMENT_CREATE" },
  { path: "/exam-policies/:id", component: LegacyPolicyRedirect, requiredPermission: "ASSESSMENT_READ" },
  { path: "/monitoring-configs", component: MonitoringAssessmentListPage, requiredPermission: "ASSESSMENT_UPDATE" },
  { path: "/monitoring-configs/create", component: MonitoringConfigCreatePage, requiredPermission: "ASSESSMENT_UPDATE" },
  { path: "/monitoring-configs/:configId/edit", component: MonitoringConfigCreatePage, requiredPermission: "ASSESSMENT_UPDATE" },
  { path: "/teacher/assessments/:assessmentId/monitoring/participants/:participantId", component: MonitoringParticipantDetailsPage },
  { path: "/teacher/assessments/:assessmentId/monitoring/report", component: MonitoringAssessmentReportPage },
  { path: "/teacher/assessments/:assessmentId/monitoring/dashboard", component: TeacherMonitoringDashboardPage },
  { path: "/teacher/assessments/:assessmentId/monitoring", component: MonitoringParticipantsPage },
  { path: "/live-monitoring", component: LiveMonitoringPage, requiredPermission: "ASSESSMENT_UPDATE" },
  { path: "/assessments/create", component: AssessmentCreatePage, requiredPermission: "ASSESSMENT_CREATE" },
  { path: "/assessments/:id", component: AssessmentDetailPage, requiredPermission: "ASSESSMENT_READ" },
  { path: "/assessments/:id/edit", component: AssessmentEditPage, requiredPermission: "ASSESSMENT_UPDATE" },
  { path: "/assessments/:id/links/:linkId", component: LegacyLinkRedirect, requiredPermission: "ASSESSMENT_READ" },
  { path: "/assessments/:id/links/:linkId/attempts/:attemptId", component: LegacyAttemptRedirect, requiredPermission: "ASSESSMENT_READ" },
  { path: "/candidates/:assessmentId/:linkId", component: CandidateLinkPage, requiredPermission: "ASSESSMENT_READ" },
  { path: "/candidates/:assessmentId/:linkId/attempts", component: AttemptsParentRedirect, requiredPermission: "ASSESSMENT_READ" },
  { path: "/candidates/:assessmentId/:linkId/:memberId", component: CandidateMemberPage, requiredPermission: "ASSESSMENT_READ" },
  { path: "/candidates/:assessmentId/:linkId/attempts/:attemptId/grade", component: AttemptRubricGradingRedirect, requiredPermission: "ASSESSMENT_READ" },
  { path: "/candidates/:assessmentId/:linkId/attempts/:attemptId", component: AttemptGradingPage, requiredPermission: "ASSESSMENT_READ" },
  { path: "/candidates", component: CandidateAssessmentsPage, requiredPermission: "ASSESSMENT_READ" },
  { path: "/my-assessments", component: MyAssessmentsPage, requiredPermission: "ASSESSMENT_TAKE" },
  { path: "/candidates/:assessmentId", component: CandidateAssessmentHubPage, requiredPermission: "ASSESSMENT_READ" },
  { path: "/security-alerts", component: SecurityAlertsManagementPage, requiredPermission: "SECURITY_ALERT_READ", isModuleDriven: true },
  { path: "/payments/success", component: PaymentSuccessPage, isPublic: true, layout: "standalone" },
  { path: "/payments/fail", component: PaymentFailPage, isPublic: true, layout: "standalone" },
  { path: "/payments/cancel", component: PaymentFailPage, isPublic: true, layout: "standalone" },
  {
    path: "/password-policies",
    component: PasswordPolicyPage,
    requiredPermission: "PASSWORD_POLICY_READ",
    isModuleDriven: true,
  },
  {
    path: "/system-settings",
    component: PasswordPolicyPage,
    requiredPermission: "PASSWORD_POLICY_READ",
    isModuleDriven: true,
  },
  {
    path: "/system-management",
    component: PasswordPolicyPage,
    requiredPermission: "PASSWORD_POLICY_READ",
    isModuleDriven: true,
  },
  ...buildEntityRoutes().filter((route) => route.path !== "/class-activities"),
  { path: "/class-activities", component: ClassActivityListPage, requiredPermission: "CLASS_ACTIVITY_READ", isModuleDriven: true },
  { path: "/question-tag-groups", component: QuestionTagGroupsPage, isModuleDriven: true },
  { path: "/question-tags", component: QuestionTagsPage, isModuleDriven: true },
  { path: "/question-banks", component: QuestionBanksPage, isModuleDriven: true },
  { path: "/interview-questions", component: InterviewQuestionsPage, requiredPermission: "QUESTION_READ" },
  { path: "/audit-course", component: AuditCoursePage, requiredPermission: "QUESTION_READ" },
  { path: "/essay-question-banks", component: EssayQuestionBanksPage, requiredPermission: "QUESTION_BANK_READ" },
  { path: "/question-banks/:bankId", component: QuestionBanksPage, requiredPermission: "QUESTION_BANK_READ" },
  { path: "/question-banks/:bankId/edit", component: QuestionBanksPage, requiredPermission: "QUESTION_BANK_UPDATE" },
  { path: "/question-banks/:bankId/questions/create", component: EssayQuestionFormPage, requiredPermission: "QUESTION_CREATE" },
  { path: "/question-banks/:bankId/questions/:questionId/edit", component: EssayQuestionFormPage, requiredPermission: "QUESTION_UPDATE" },
  { path: "/essay-question-banks/create", component: EssayQuestionBankFormPage, requiredPermission: "QUESTION_BANK_CREATE" },
  { path: "/essay-question-banks/import", component: EssayQuestionImportPage, requiredPermission: "QUESTION_BANK_IMPORT" },
  { path: "/essay-question-banks/:bankId/edit", component: EssayQuestionBankFormPage, requiredPermission: "QUESTION_BANK_UPDATE" },
  { path: "/essay-question-banks/:bankId", component: EssayQuestionBankDetailPage, requiredPermission: "QUESTION_BANK_READ" },
  { path: "/coding-problems", component: CodingProblemsPage, isModuleDriven: true },
  { path: "/coding-problems/banks/create", component: CodingQuestionBankCreatePage, requiredPermission: "QUESTION_BANK_CREATE" },
  { path: "/coding-problems/banks/:bankId/edit", component: CodingQuestionBankCreatePage, requiredPermission: "QUESTION_BANK_UPDATE" },
  { path: "/coding-problems/banks/:bankId", component: CodingQuestionBankDetailPage, requiredPermission: "QUESTION_BANK_READ" },
  { path: "/coding-problems/create", component: CodingProblemsPage, requiredPermission: "QUESTION_CREATE" },
  { path: "/coding-problems/:id/edit", component: CodingProblemsPage, requiredPermission: "QUESTION_UPDATE" },
  { path: "/coding-problems/:id/review", component: CodingProblemReviewPage, requiredPermission: "QUESTION_READ" },
  {
    path: "/question-banks",
    component: QuestionBanksPage,
    isModuleDriven: true,
  },
  { path: "/questions", component: QuestionsRedirect, isModuleDriven: true },
  { path: "/preview/assigned-reviews/:assignmentId", component: ReviewDetailPage, isPublic: true },
  { path: "/preview/assigned-reviews", component: AssignedReviewsPage, isPublic: true },
  { path: "/preview/peer-review-assignments", component: PeerReviewAssignmentsPage, isPublic: true },
  { path: "/preview/question-tag-groups", component: QuestionCatalogPreviewPage, isPublic: true },
  { path: "/preview/question-tags", component: QuestionCatalogPreviewPage, isPublic: true },
  { path: "/preview/question-banks", component: QuestionBanksPreviewPage, isPublic: true },
  { path: "/preview/question-banks/:bankId", component: QuestionBanksPreviewPage, isPublic: true },
  { path: "/preview/question-banks/:bankId/edit", component: QuestionBanksPreviewPage, isPublic: true },
  { path: "/preview/questions", component: QuestionBanksPreviewPage, isPublic: true },
  { path: "/topic-sessions", component: () => createElement(Navigate, { to: "/topic-session", replace: true }) },
  { path: "/topic-chapters", component: () => createElement(Navigate, { to: "/topic-chapter", replace: true }) },
  { path: "/enrollment", component: () => createElement(Navigate, { to: "/enrollments", replace: true }) },
  { path: "/students", component: StudentAreaRedirect },
  { path: "/fams/danh-sach-toan-bo-hoc-vien", component: () => createElement(Navigate, { to: "/enrollments", replace: true }) },

  { path: "/forum", component: ForumListPage },
  { path: "/forum/new", component: ForumCreateQuestionPage },
  { path: "/forum/:id", component: ForumDetailPage },
  { path: "/testing-studio", component: TestingStudioPage },
  { path: "/learning-assistant", component: LearningAssistantPage },
  { path: "/learning-assistant/take/:assessmentId", component: AttemptTakePage, layout: "standalone" },
  { path: "/admin/skill-mappings", component: AdminSkillMappingPage, requiredPermission: "SKILL_READ" },
  { path: "/not-found-page", component: NotFoundPage, isPublic: true },
  { path: "/login", component: LoginPage, isPublic: true },
  { path: "/initial-password", component: InitialPasswordRedirectPage, isPublic: true },
  { path: "/logout", component: LogoutPage, isPublic: true },
  { path: "/forgot-password", component: ForgotPasswordPage, isPublic: true },
  { path: "/set-password", component: SetPasswordPage, isPublic: true },
  { path: "/oauth2/redirect", component: OAuth2RedirectPage, isPublic: true },
  { path: "/unauthorized", component: Unauthorized, isPublic: true },
];

const themedComponents = new Map<ComponentType, ComponentType>();
export const routes: RouteConfig[] = routeDefinitions.map(route => {
  if (!usesQuestionCatalogTheme(route.path)) return route;
  let themed = themedComponents.get(route.component);
  if (!themed) {
    themed = withQuestionCatalogTheme(route.component);
    themedComponents.set(route.component, themed);
  }
  return { ...route, component: themed };
});
