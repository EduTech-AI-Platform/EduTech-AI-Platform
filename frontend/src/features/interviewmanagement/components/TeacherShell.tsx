import { FlaskConical, KeyRound, ListChecks, Map } from "lucide-react";
import { useSelector } from "react-redux";
import { Navigate, NavLink, Outlet } from "react-router-dom";
import type { RootState } from "@/shared/auth/store/store";
import { Switch } from "@/shared/components/ui/switch";
import { cn } from "@/shared/lib/utils";
import { isDemoMode } from "../api/interview.api";
import { INTERVIEW_PATHS } from "../constants/interview.constants";
import { useAiOutage } from "../hooks/useInterviewQueries";
import { DemoNotice } from "./DemoNotice";

const LOGIN_PATH = "/login";

const NAV_ITEMS = [
    { to: INTERVIEW_PATHS.teacher, label: "Interviews", icon: ListChecks, end: true },
    { to: INTERVIEW_PATHS.teacherSettings, label: "Settings", icon: KeyRound, end: false },
] as const;

function OutageSwitch() {
    const { enabled, change } = useAiOutage();
    return (
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <FlaskConical className="size-3.5" aria-hidden="true" />
            Simulate AI outage
            <Switch checked={enabled} onCheckedChange={change} aria-label="Simulate AI outage" />
        </label>
    );
}

export function TeacherShell() {
    const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);
    if (!isDemoMode && !isAuthenticated) {
        return <Navigate to={LOGIN_PATH} replace />;
    }
    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <header className="border-b bg-white">
                <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div className="flex items-center gap-6">
                        <p className="text-sm font-semibold tracking-tight">AI Interview <span className="font-normal text-muted-foreground">· Teacher</span></p>
                        <nav className="flex gap-1" aria-label="Teacher navigation">
                            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
                                <NavLink
                                    key={to}
                                    to={to}
                                    end={end}
                                    className={({ isActive }) => cn(
                                        "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm hover:bg-slate-100",
                                        isActive && "bg-slate-100 font-medium",
                                    )}
                                >
                                    <Icon className="size-4" aria-hidden="true" /> {label}
                                </NavLink>
                            ))}
                        </nav>
                    </div>
                    <div className="flex items-center gap-4">
                        {isDemoMode && <OutageSwitch />}
                        <NavLink to={INTERVIEW_PATHS.hub} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
                            <Map className="size-4" aria-hidden="true" /> Flow guide
                        </NavLink>
                    </div>
                </div>
            </header>
            <main className="mx-auto max-w-6xl space-y-4 px-4 py-6">
                <DemoNotice />
                <Outlet />
            </main>
        </div>
    );
}
