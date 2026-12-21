import { Fragment } from "react";
import { Navigate, Route } from "react-router-dom";
import { isDemoMode } from "./api/interview.api";
import { TeacherShell } from "./components/TeacherShell";
import { INTERVIEW_PATHS } from "./constants/interview.constants";
import AiSettingsPage from "./pages/AiSettingsPage";
import InterviewDemoHubPage from "./pages/InterviewDemoHubPage";
import InterviewDetailPage from "./pages/InterviewDetailPage";
import InterviewJoinPage from "./pages/InterviewJoinPage";
import InterviewListPage from "./pages/InterviewListPage";
import NewInterviewPage from "./pages/NewInterviewPage";

const TEACHER_CHILD_PATHS = { settings: "settings", create: "new", detail: ":id" } as const;

export const interviewRoutes = (
    <Fragment>
        <Route path={INTERVIEW_PATHS.candidateJoin} element={<InterviewJoinPage />} />
        <Route path={INTERVIEW_PATHS.hub} element={<InterviewDemoHubPage />} />
        {!isDemoMode && (
            <Route
                path={INTERVIEW_PATHS.teacherSettings}
                element={<Navigate to="/interview-settings" replace />}
            />
        )}
        <Route path={INTERVIEW_PATHS.teacher} element={<TeacherShell />}>
            <Route index element={<InterviewListPage />} />
            {isDemoMode && <Route path={TEACHER_CHILD_PATHS.settings} element={<AiSettingsPage />} />}
            <Route path={TEACHER_CHILD_PATHS.create} element={<NewInterviewPage />} />
            <Route path={TEACHER_CHILD_PATHS.detail} element={<InterviewDetailPage />} />
        </Route>
    </Fragment>
);
