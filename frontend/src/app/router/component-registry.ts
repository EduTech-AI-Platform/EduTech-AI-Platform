import { ClassActivityListPage } from "@/features/coursemanagement/pages/class-activity/ClassActivityListPage";
import UserReportPage from "@/features/usermanagement/pages/user-report/UserReportPage";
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
import InviteLinkDetailPage from "@/features/testmanagement/pages/invite-link/InviteLinkDetailPage";
import AttemptGradingPage from "@/features/testmanagement/pages/attempt-grading/AttemptGradingPage";
import CandidateAssessmentsPage from "@/features/testmanagement/pages/candidates/CandidateAssessmentsPage";
import CandidateGroupListPage from "@/features/testmanagement/pages/candidate-group/CandidateGroupListPage";
import CandidateGroupDetailPage from "@/features/testmanagement/pages/candidate-group/CandidateGroupDetailPage";
import AssessmentListPage from "@/features/testmanagement/pages/assessment/AssessmentListPage";
import AssessmentCreatePage from "@/features/testmanagement/pages/assessment/AssessmentCreatePage";
import AssessmentDetailPage from "@/features/testmanagement/pages/assessment/AssessmentDetailPage";
import AssessmentEditPage from "@/features/testmanagement/pages/assessment/AssessmentEditPage";
import ExamPolicyListPage from "@/features/testmanagement/pages/exam-policy/ExamPolicyListPage";
import ExamPolicyEditorPage from "@/features/testmanagement/pages/exam-policy/ExamPolicyEditorPage";
import QuestionTagGroupsPage from "@/features/testmanagement/pages/question-catalog/QuestionTagGroupsPage";
import QuestionTagsPage from "@/features/testmanagement/pages/question-catalog/QuestionTagsPage";
import QuestionBanksPage, { QuestionBanksPreviewPage } from "@/features/testmanagement/pages/question-catalog/QuestionBanksPage";
import CodingProblemsPage from "@/features/testmanagement/pages/question-catalog/CodingProblemsPage";
import CodingProblemReviewPage from "@/features/testmanagement/pages/question-catalog/CodingProblemReviewPage";
import CodingQuestionBankCreatePage from "@/features/testmanagement/pages/question-catalog/CodingQuestionBankCreatePage";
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
import AiVideoStudioPage from "@/features/coursemanagement/pages/online-course-studio/AiVideoStudioPage";
import TeacherLandingPage from "@/app/pages/role-home/teacher/TeacherLandingPage";
import UserImportPage from "@/features/usermanagement/pages/user/UserImportPage";
import PasswordPolicyPage from "@/features/usermanagement/pages/password-policy/PasswordPolicyPage";
import SecurityAlertsManagementPage from "@/app/pages/dashboard/SecurityAlertsManagementPage";
import { Navigate } from "react-router-dom";
import { createElement, type ComponentType } from "react";
import { buildEntityRoutes } from "./build-router";
import {
  INSTRUCTOR_DASHBOARD_PERMISSION,
  TRAINEE_DASHBOARD_PERMISSION,
} from "@/shared/utils/rbac.utils";

export interface RouteConfig {
  path: string;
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

export const routes: RouteConfig[] = [
  { path: "/user-reports", component: UserReportPage, requiredPermissions: ["USER_REPORT_READ", "USER_READ"], requireAll: true, isModuleDriven: true },
  ...(import.meta.env.DEV ? [
    { path: "/peer-reviews/submitted-works", component: SubmittedDemoWorksPage, requiredPermission: import.meta.env.DEV ? undefined : "REVIEW_MODERATE" },
    { path: "/preview/submitted-works", component: SubmittedDemoWorksPage, requiredPermission: import.meta.env.DEV ? undefined : "REVIEW_MODERATE" },
  ] : []),
  { path: "/course-dashboard", component: CourseDashboardPage, isModuleDriven: true },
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
  { path: "/users/import", component: UserImportPage, requiredPermissions: ["USER_IMPORT", "USER_ASSIGN_ROLE"], requireAll: true },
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
  { path: "/peer-reviews/my-assignments/:assignmentId", component: ReviewDetailPage },
  { path: "/peer-reviews/my-assignments", component: AssignedReviewsPage },
  { path: "/peer-reviews/assignments", component: PeerReviewAssignmentsPage },
  { path: "/assessment/:id", component: AssessmentTakingPage, requiredPermission: "ASSESSMENT_READ" },
  {
    path: "/assessment/:id",
    component: AssessmentTakingPage,
    requiredPermission: "ASSESSMENT_READ",
  },
  {
    path: "/take/:assessmentId",
    component: AttemptTakePage,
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
  { path: "/manage-courses/:courseId", component: OnlineCourseBuilderPage },
  { path: "/ai-video-studio", component: AiVideoStudioPage },
  {
    path: "/teacher",
    component: TeacherLandingPage,
    requiredPermission: INSTRUCTOR_DASHBOARD_PERMISSION,
  },
  { path: "/exam-policies", component: ExamPolicyListPage, requiredPermission: "ASSESSMENT_READ" },
  { path: "/exam-policies/create", component: ExamPolicyEditorPage, requiredPermission: "ASSESSMENT_CREATE" },
  { path: "/exam-policies/:id", component: ExamPolicyEditorPage, requiredPermission: "ASSESSMENT_READ" },
  { path: "/assessments/create", component: AssessmentCreatePage, requiredPermission: "ASSESSMENT_CREATE" },
  { path: "/assessments/:id", component: AssessmentDetailPage, requiredPermission: "ASSESSMENT_READ" },
  { path: "/assessments/:id/edit", component: AssessmentEditPage, requiredPermission: "ASSESSMENT_UPDATE" },
  { path: "/assessments/:id/links/:linkId", component: InviteLinkDetailPage, requiredPermission: "ASSESSMENT_READ" },
  { path: "/candidates", component: CandidateAssessmentsPage, requiredPermission: "ASSESSMENT_READ" },
  { path: "/assessments/:id/links/:linkId/attempts/:attemptId", component: AttemptGradingPage, requiredPermission: "ASSESSMENT_READ" },
  { path: "/security-alerts", component: SecurityAlertsManagementPage, requiredPermission: "SECURITY_ALERT_READ", isModuleDriven: true },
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
  { path: "/coding-problems", component: CodingProblemsPage, isModuleDriven: true },
  { path: "/coding-problems/banks/create", component: CodingQuestionBankCreatePage, requiredPermission: "ASSESSMENT_CREATE" },
  { path: "/coding-problems/create", component: CodingProblemsPage, requiredPermission: "ASSESSMENT_CREATE" },
  { path: "/coding-problems/:id/edit", component: CodingProblemsPage, requiredPermission: "ASSESSMENT_UPDATE" },
  { path: "/coding-problems/:id/review", component: CodingProblemReviewPage, requiredPermission: "ASSESSMENT_READ" },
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
  { path: "/preview/questions", component: QuestionBanksPreviewPage, isPublic: true },
  { path: "/topic-sessions", component: () => createElement(Navigate, { to: "/topic-session", replace: true }) },
  { path: "/topic-chapters", component: () => createElement(Navigate, { to: "/topic-chapter", replace: true }) },
  { path: "/enrollment", component: () => createElement(Navigate, { to: "/enrollments", replace: true }) },
  { path: "/students", component: StudentAreaRedirect },
  { path: "/fams/danh-sach-toan-bo-hoc-vien", component: () => createElement(Navigate, { to: "/enrollments", replace: true }) },

  { path: "/not-found-page", component: NotFoundPage, isPublic: true },
  { path: "/login", component: LoginPage, isPublic: true },
  { path: "/initial-password", component: InitialPasswordRedirectPage, isPublic: true },
  { path: "/logout", component: LogoutPage, isPublic: true },
  { path: "/forgot-password", component: ForgotPasswordPage, isPublic: true },
  { path: "/set-password", component: SetPasswordPage, isPublic: true },
  { path: "/oauth2/redirect", component: OAuth2RedirectPage, isPublic: true },
  { path: "/unauthorized", component: Unauthorized, isPublic: true },
];
