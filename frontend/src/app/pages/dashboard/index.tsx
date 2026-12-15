import { ArrowRight, BarChart3, Calendar, ListChevronsUpDown, Radio, Tags } from "lucide-react";
import React, { useState } from "react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { LocationWidget } from "@/app/pages/dashboard/components/LocationWidget";
import { Button } from "@/shared/components/ui/button";
import { Link } from "react-router-dom";
import { SecurityAlertsWidget } from "@/app/pages/dashboard/components/SecurityAlertsWidget";
import { DepartmentStatsWidget } from "@/app/pages/dashboard/components/DepartmentStatsWidget";
import { ExecutiveKpiRow } from "@/app/pages/dashboard/components/ExecutiveKpiRow";
import { OnlineUsersModal } from "@/app/pages/dashboard/components/OnlineUsersModal";
import { useOnlineUsers } from "@/shared/presence/hooks/useOnlineUsers";

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = [CURRENT_YEAR, CURRENT_YEAR - 1, CURRENT_YEAR - 2];

export const Dashboard: React.FC = () => {
    // TODO: Add month and locationId filters once course-service and assessment-service expose those params.
    const [selectedYear, setSelectedYear] = useState<number | null>(CURRENT_YEAR);
    const [isOnlineModalOpen, setIsOnlineModalOpen] = useState(false);
    const onlineData = useOnlineUsers();

    return (
        <MainLayout>
            {/* Topbar: Title + Year Filter */}
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
                        <BarChart3 className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold tracking-tight text-slate-900">
                            Executive Overview
                        </h1>
                        <p className="text-xs text-slate-500">
                            FAMS S26 · Training Management System
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm shadow-sm">
                        <Calendar className="h-4 w-4 text-slate-400" />
                        <select
                            aria-label="Filter by year"
                            value={selectedYear ?? "all"}
                            onChange={(e) => {
                                const val = e.target.value;
                                setSelectedYear(val === "all" ? null : Number(val));
                            }}
                            className="bg-transparent text-sm font-medium text-slate-700 focus:outline-none"
                        >
                            {YEAR_OPTIONS.map((y) => (
                                <option key={y} value={y}>
                                    Year {y}
                                </option>
                            ))}
                            <option value="all">All Years</option>
                        </select>
                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            onlineData.refetch();
                            setIsOnlineModalOpen(true);
                        }}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
                    >
                        <span className="relative flex h-2 w-2">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
                        </span>
                        <Radio className="h-3.5 w-3.5 text-slate-500" />
                        <span>
                            {onlineData.isLoading ? "..." : `${onlineData.totalOnline} online`}
                        </span>
                    </button>
                </div>
            </div>

            {/* Row 1: 4 Executive KPI Cards */}
            <div className="mb-6">
                <ExecutiveKpiRow year={selectedYear} />
            </div>

            <div className="mb-6">
                <DepartmentStatsWidget year={selectedYear} />

                {/* <UserStatusChart /> */}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="min-w-0 lg:col-span-2">
                    {/* <MonthlyUsersWidget /> */}
                    <SecurityAlertsWidget/>
                </div>

                <div className="min-w-0 lg:col-span-1">
                    <LocationWidget />
                </div>
            </div>

            <section className="mt-8">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Question catalog</h3>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="flex items-center justify-between gap-4 rounded-lg border bg-white p-6 shadow-sm">
                        <div className="flex items-center gap-4">
                            <Tags className="size-8 text-blue-700" />
                            <div>
                                <h4 className="font-semibold text-gray-900">Question Tags</h4>
                                <p className="mt-1 text-sm text-gray-500">Manage tags used to organize questions.</p>
                            </div>
                        </div>
                        <Button asChild>
                            <Link to="/question-tags">Manage tags<ArrowRight className="ml-2 size-4" /></Link>
                        </Button>
                    </div>
                    <div className="flex items-center justify-between gap-4 rounded-lg border bg-white p-6 shadow-sm">
                        <div className="flex items-center gap-4">
                            <ListChevronsUpDown className="size-8 text-blue-700" />
                            <div>
                                <h4 className="font-semibold text-gray-900">Question Banks</h4>
                                <p className="mt-1 text-sm text-gray-500">Create and organize reusable Question Banks.</p>
                            </div>
                        </div>
                        <Button asChild>
                            <Link to="/question-banks">Manage sets<ArrowRight className="ml-2 size-4" /></Link>
                        </Button>
                    </div>
                </div>
            </section>

            <OnlineUsersModal
                open={isOnlineModalOpen}
                onOpenChange={(open) => {
                    setIsOnlineModalOpen(open);
                    if (open) {
                        onlineData.refetch();
                    }
                }}
                users={onlineData.users}
                totalOnline={onlineData.totalOnline}
                activeCount={onlineData.activeCount}
                idleCount={onlineData.idleCount}
                onRefresh={onlineData.refetch}
                isLoading={onlineData.isLoading}
            />
        </MainLayout>
    );
};
