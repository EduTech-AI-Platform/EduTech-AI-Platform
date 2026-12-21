import { RoleSwitchProvider } from "@/shared/auth/context/RoleSwitchContext";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Bot, FlaskConical, KeyRound, ListChecks, Map } from "lucide-react";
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
        <label className="flex items-center gap-2 rounded-full border border-border/80 bg-muted/40 px-3 py-1 text-xs text-muted-foreground">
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
    if (!isDemoMode) {
        return (
            <RoleSwitchProvider>
                <MainLayout pathName={{ "ai-interviews": "Individual interviews", new: "New interview", settings: "AI settings" }}>
                    <Outlet />
                </MainLayout>
            </RoleSwitchProvider>
        );
    }
    return (
        <div className="min-h-screen bg-muted/25 text-foreground">
            <header className="sticky top-0 z-30 border-b border-border/80 bg-background/95 backdrop-blur-sm">
                <div className="mx-auto flex min-h-14 max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
                    <div className="flex flex-wrap items-center gap-3 sm:gap-6">
                        <div className="flex items-center gap-2">
                            <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                                <Bot className="size-4" aria-hidden="true" />
                            </span>
                            <p className="text-sm font-semibold tracking-tight">
                                AI Interview <span className="font-normal text-muted-foreground">· Teacher</span>
                            </p>
                        </div>
                        <nav className="flex flex-wrap gap-1" aria-label="Teacher navigation">
                            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
                                <NavLink
                                    key={to}
                                    to={to}
                                    end={end}
                                    className={({ isActive }) => cn(
                                        "flex min-h-8 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                                        isActive && "bg-accent font-medium text-accent-foreground",
                                    )}
                                >
                                    <Icon className="size-4" aria-hidden="true" /> {label}
                                </NavLink>
                            ))}
                        </nav>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        {isDemoMode && <OutageSwitch />}
                        <NavLink
                            to={INTERVIEW_PATHS.hub}
                            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                        >
                            <Map className="size-4" aria-hidden="true" /> Flow guide
                        </NavLink>
                    </div>
                </div>
            </header>
            <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
                <DemoNotice />
                <Outlet />
            </main>
        </div>
    );
}
