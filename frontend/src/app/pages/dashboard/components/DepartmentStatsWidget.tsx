import React, { useEffect, useMemo, useState } from "react";
import {
    BookOpen,
    Building,
    Building2,
    ChevronDown,
    ChevronRight,
    GraduationCap,
    MapPin,
    RefreshCw,
    Search,
    Sparkles,
    Users,
    X,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { dashboardApi, type DepartmentDashboardStats } from "@/app/api/dashboard.api";
import { departmentApi } from "@/features/usermanagement/api/department.api";
import type { DepartmentDTO } from "@/features/usermanagement/types";
import type { CourseDashboardSummaryResponse } from "@/features/coursemanagement/types/course-dashboard.types";
import type { AssessmentDashboard } from "@/features/testmanagement/types/assessment-dashboard";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface DepartmentStatsWidgetProps {
    year?: number | null;
}

export const DepartmentStatsWidget: React.FC<DepartmentStatsWidgetProps> = ({ year = null }) => {
    const queryClient = useQueryClient();
    const [selectedLocation, setSelectedLocation] = useState<string>("all");
    const [selectedDeptId, setSelectedDeptId] = useState<number | null>(null);
    const [deptSearch, setDeptSearch] = useState<string>("");
    const [collapsedIds, setCollapsedIds] = useState<Set<number>>(new Set());
    const [insightNonce, setInsightNonce] = useState<number>(0);

    const { data: deptData, isLoading: deptLoading } = useQuery({
        queryKey: ["department-list-stats-widget"],
        queryFn: () => departmentApi.getPage({ page: 0, size: 500, sort: "name,asc" }),
        staleTime: 60_000,
        refetchOnWindowFocus: false,
    });

    const allDepartments: DepartmentDTO[] = useMemo(
        () => ((deptData?.content ?? (deptData as any)?.items ?? []) as DepartmentDTO[]),
        [deptData],
    );

    const locationOptions = useMemo(() => {
        const names = new Set<string>();
        allDepartments.forEach((d) => {
            if (d.locationName) names.add(d.locationName);
        });
        return Array.from(names).sort((a, b) => a.localeCompare(b));
    }, [allDepartments]);

    const filteredDepartments = useMemo(() => {
        const byLoc =
            selectedLocation === "all"
                ? allDepartments
                : allDepartments.filter((d) => d.locationName === selectedLocation);
        const term = deptSearch.trim().toLowerCase();
        if (!term) return byLoc;
        return byLoc.filter(
            (d) =>
                d.name?.toLowerCase().includes(term) ||
                d.code?.toLowerCase().includes(term) ||
                d.locationName?.toLowerCase().includes(term),
        );
    }, [allDepartments, selectedLocation, deptSearch]);

    const deptTree = useMemo(() => {
        type DeptNode = { dept: DepartmentDTO; children: DeptNode[]; level: number };
        const nodeMap = new Map<number, DeptNode>();
        filteredDepartments.forEach((d) => {
            if (d.id != null) nodeMap.set(Number(d.id), { dept: d, children: [], level: 0 });
        });
        const roots: DeptNode[] = [];
        filteredDepartments.forEach((d) => {
            if (d.id == null) return;
            const node = nodeMap.get(Number(d.id))!;
            const parentId = d.parentDepartmentId != null ? Number(d.parentDepartmentId) : null;
            if (parentId != null && nodeMap.has(parentId)) {
                nodeMap.get(parentId)!.children.push(node);
            } else {
                roots.push(node);
            }
        });
        const assignLevels = (nodes: DeptNode[], level: number) => {
            nodes.forEach((n) => {
                n.level = level;
                assignLevels(n.children, level + 1);
            });
        };
        assignLevels(roots, 0);
        return roots;
    }, [filteredDepartments]);

    // Auto-select first department when list loads or location filter changes
    useEffect(() => {
        if (filteredDepartments.length === 0) {
            setSelectedDeptId(null);
            return;
        }
        const stillExists = filteredDepartments.some((d) => Number(d.id) === selectedDeptId);
        if (!stillExists) {
            const firstId = Number(filteredDepartments[0]?.id);
            if (Number.isFinite(firstId)) {
                setSelectedDeptId(firstId);
            }
        }
    }, [filteredDepartments, selectedDeptId]);

    const selectedDept = useMemo(
        () => filteredDepartments.find((d) => Number(d.id) === selectedDeptId) ?? null,
        [filteredDepartments, selectedDeptId],
    );

    const deptStatsQuery = useQuery({
        queryKey: ["department-dashboard-stats", selectedDeptId],
        queryFn: () => dashboardApi.getDepartmentStats(selectedDeptId!),
        enabled: selectedDeptId !== null && Number.isFinite(selectedDeptId),
        retry: 1,
        refetchOnWindowFocus: false,
    });

    const stats: DepartmentDashboardStats | null = deptStatsQuery.data ?? null;
    const deptUserCount = selectedDept?.totalUserCount ?? selectedDept?.userCount ?? 0;

    // Read cached KPI snapshots without triggering duplicate requests
    const cachedCourseSummary = queryClient.getQueryData<CourseDashboardSummaryResponse>([
        "executive-dashboard",
        "course-summary",
        year,
    ]);
    const cachedAssessment = queryClient.getQueryData<AssessmentDashboard>([
        "executive-dashboard",
        "assessment",
        year,
    ]);

    const aiInsightQuery = useQuery({
        queryKey: ["department-ai-insight", selectedDeptId, year, insightNonce],
        queryFn: () =>
            dashboardApi.getAiInsight({
                departmentName: stats?.departmentName ?? selectedDept?.name,
                locationName: selectedDept?.locationName ?? undefined,
                totalClasses: stats?.totalClasses ?? 0,
                totalTrainees: stats?.totalTrainees ?? 0,
                totalInstructors: stats?.totalInstructors ?? 0,
                totalUsers: deptUserCount,
                year,
                ongoingClasses: cachedCourseSummary?.ongoingClasses,
                pendingGrading: cachedAssessment?.scores?.pendingGrading,
                attendanceRate: cachedCourseSummary?.attendanceRate,
            }),
        enabled: selectedDeptId !== null && !deptStatsQuery.isLoading && stats !== null,
        retry: 0,
        staleTime: 5 * 60_000,
        refetchOnWindowFocus: false,
    });

    return (
        <div className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-sm">
            {/* Header Widget with Location Filter */}
            <div className="mb-5 flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5">
                    <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
                        <Building2 className="size-5" />
                    </div>
                    <div>
                        <h3 className="text-base font-semibold text-slate-900">
                            Department &amp; Location Overview
                        </h3>
                        <p className="text-xs text-slate-500">
                            Select a department to inspect training metrics and AI insight
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-1.5 text-xs">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        <select
                            aria-label="Filter departments by location"
                            value={selectedLocation}
                            onChange={(e) => setSelectedLocation(e.target.value)}
                            className="bg-transparent font-medium text-slate-700 focus:outline-none"
                        >
                            <option value="all">All Locations ({locationOptions.length})</option>
                            {locationOptions.map((loc) => (
                                <option key={loc} value={loc}>
                                    {loc}
                                </option>
                            ))}
                        </select>
                    </div>

                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                        {filteredDepartments.length} departments
                    </span>
                </div>
            </div>

            {/* Layout Grid */}
            <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-12">
                {/* Left Column: Search + Department List (self-contained, no shared HierarchySidebar) */}
                <div className="flex max-h-[340px] flex-col overflow-hidden rounded-xl border border-slate-200/80 bg-white md:col-span-4">
                    <div className="border-b border-slate-100 p-2.5">
                        <div className="relative">
                            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                            <input
                                type="text"
                                placeholder="Search departments..."
                                value={deptSearch}
                                onChange={(e) => setDeptSearch(e.target.value)}
                                className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50/60 pl-8 pr-7 text-xs text-slate-700 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none"
                            />
                            {deptSearch && (
                                <button
                                    type="button"
                                    onClick={() => setDeptSearch("")}
                                    className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded text-slate-400 hover:text-slate-600"
                                >
                                    <X className="h-3 w-3" />
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="flex-1 space-y-0.5 overflow-y-auto p-2">
                        {deptLoading ? (
                            <div className="space-y-2 p-2">
                                {[1, 2, 3, 4].map((i) => (
                                    <Skeleton key={i} className="h-10 w-full rounded-lg" />
                                ))}
                            </div>
                        ) : deptTree.length === 0 ? (
                            <div className="py-8 text-center text-xs text-slate-400">
                                No departments found
                            </div>
                        ) : (
                            (() => {
                                const renderNodes = (nodes: typeof deptTree): React.ReactNode =>
                                    nodes.map((node) => {
                                        const id = Number(node.dept.id);
                                        const isSelected = selectedDeptId === id;
                                        const hasChildren = node.children.length > 0;
                                        const isCollapsed = collapsedIds.has(id);
                                        const userCount =
                                            node.dept.totalUserCount ?? node.dept.userCount ?? 0;

                                        return (
                                            <div key={id} className="space-y-0.5">
                                                <div
                                                    onClick={() => setSelectedDeptId(id)}
                                                    style={{ paddingLeft: `${node.level * 14 + 8}px` }}
                                                    className={`flex cursor-pointer items-center justify-between rounded-lg py-1.5 pr-2 text-sm transition-colors ${
                                                        isSelected
                                                            ? "border-l-2 border-indigo-600 bg-indigo-50/70 font-semibold text-slate-900"
                                                            : "text-slate-700 hover:bg-slate-50"
                                                    }`}
                                                >
                                                    <div className="flex min-w-0 flex-1 items-center gap-1.5 pr-1.5">
                                                        {hasChildren ? (
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setCollapsedIds((prev) => {
                                                                        const next = new Set(prev);
                                                                        if (next.has(id)) next.delete(id);
                                                                        else next.add(id);
                                                                        return next;
                                                                    });
                                                                }}
                                                                className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                                                            >
                                                                {isCollapsed ? (
                                                                    <ChevronRight className="h-3.5 w-3.5" />
                                                                ) : (
                                                                    <ChevronDown className="h-3.5 w-3.5" />
                                                                )}
                                                            </button>
                                                        ) : (
                                                            <span className="h-5 w-5 shrink-0" />
                                                        )}

                                                        <div className="min-w-0 flex-1 leading-snug">
                                                            <div className="flex items-center justify-between gap-1.5">
                                                                <span className="truncate text-xs font-medium">
                                                                    {node.dept.name || node.dept.code}
                                                                </span>
                                                                <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                                                    {userCount}
                                                                </span>
                                                            </div>
                                                            <div className="mt-0.5 flex items-center justify-between text-[10px] text-slate-400">
                                                                <span className="font-mono">
                                                                    {node.dept.code}
                                                                </span>
                                                                {node.dept.locationName && (
                                                                    <span className="flex max-w-[110px] items-center gap-0.5 truncate">
                                                                        <MapPin className="h-2.5 w-2.5 shrink-0" />
                                                                        <span className="truncate">
                                                                            {node.dept.locationName}
                                                                        </span>
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {hasChildren && !isCollapsed && (
                                                    <div className="space-y-0.5">
                                                        {renderNodes(node.children)}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    });
                                return renderNodes(deptTree);
                            })()
                        )}
                    </div>
                </div>

                {/* Right Column: Stats + AI Insight */}
                <div className="flex flex-col gap-4 md:col-span-8">
                    {deptStatsQuery.isLoading ? (
                        <div className="space-y-4">
                            <Skeleton className="h-10 w-full rounded-lg" />
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                {[1, 2, 3, 4].map((i) => (
                                    <Skeleton key={i} className="h-24 rounded-xl" />
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-4 py-2.5">
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-medium text-slate-500">
                                        Currently Viewing:
                                    </span>
                                    <span className="text-sm font-bold text-indigo-600">
                                        {stats?.departmentName || selectedDept?.name || "N/A"}
                                    </span>
                                </div>
                                {selectedDept?.locationName && (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600">
                                        <MapPin className="h-3 w-3 text-indigo-500" />
                                        {selectedDept.locationName}
                                    </span>
                                )}
                            </div>

                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                <div className="flex flex-col justify-between rounded-xl border border-blue-100 bg-blue-50/70 p-4 transition-shadow hover:shadow-sm">
                                    <div className="mb-2 flex items-center justify-between text-blue-600">
                                        <span className="text-xs font-medium text-blue-700">Classes</span>
                                        <BookOpen className="size-4" />
                                    </div>
                                    <div className="text-2xl font-bold text-slate-900">
                                        {stats?.totalClasses ?? 0}
                                    </div>
                                    <span className="mt-1 text-[11px] text-blue-700/80">Total classes</span>
                                </div>

                                <div className="flex flex-col justify-between rounded-xl border border-emerald-100 bg-emerald-50/70 p-4 transition-shadow hover:shadow-sm">
                                    <div className="mb-2 flex items-center justify-between text-emerald-600">
                                        <span className="text-xs font-medium text-emerald-700">Trainees</span>
                                        <GraduationCap className="size-4" />
                                    </div>
                                    <div className="text-2xl font-bold text-slate-900">
                                        {stats?.totalTrainees ?? 0}
                                    </div>
                                    <span className="mt-1 text-[11px] text-emerald-700/80">Enrolled</span>
                                </div>

                                <div className="flex flex-col justify-between rounded-xl border border-purple-100 bg-purple-50/70 p-4 transition-shadow hover:shadow-sm">
                                    <div className="mb-2 flex items-center justify-between text-purple-600">
                                        <span className="text-xs font-medium text-purple-700">Instructors</span>
                                        <Users className="size-4" />
                                    </div>
                                    <div className="text-2xl font-bold text-slate-900">
                                        {stats?.totalInstructors ?? 0}
                                    </div>
                                    <span className="mt-1 text-[11px] text-purple-700/80">Assigned</span>
                                </div>

                                <div className="flex flex-col justify-between rounded-xl border border-amber-100 bg-amber-50/70 p-4 transition-shadow hover:shadow-sm">
                                    <div className="mb-2 flex items-center justify-between text-amber-600">
                                        <span className="text-xs font-medium text-amber-700">Users</span>
                                        <Building className="size-4" />
                                    </div>
                                    <div className="text-2xl font-bold text-slate-900">
                                        {deptUserCount}
                                    </div>
                                    <span className="mt-1 text-[11px] text-amber-700/80">In department</span>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* AI Operational Insight Banner */}
                    <div className="rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50/70 via-white to-violet-50/70 p-4">
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-indigo-600 text-white">
                                    <Sparkles className="h-3.5 w-3.5" />
                                </span>
                                <span className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                                    AI Operational Insight
                                </span>
                                {aiInsightQuery.data?.source === "ai" && (
                                    <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                                        Gemini
                                    </span>
                                )}
                            </div>

                            <button
                                type="button"
                                onClick={() => setInsightNonce((n) => n + 1)}
                                disabled={aiInsightQuery.isFetching || selectedDeptId === null}
                                className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-white px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
                            >
                                <RefreshCw
                                    className={`h-3 w-3 ${aiInsightQuery.isFetching ? "animate-spin" : ""}`}
                                />
                                Regenerate
                            </button>
                        </div>

                        {aiInsightQuery.isLoading || aiInsightQuery.isFetching ? (
                            <div className="space-y-1.5 pt-1">
                                <Skeleton className="h-3.5 w-full" />
                                <Skeleton className="h-3.5 w-3/4" />
                            </div>
                        ) : aiInsightQuery.isError ? (
                            <p className="text-xs text-slate-500">
                                Unable to load AI insight right now. Click Regenerate to try again.
                            </p>
                        ) : (
                            <p className="text-sm leading-relaxed text-slate-700">
                                {aiInsightQuery.data?.insight ||
                                    "Select a department to generate an operational insight."}
                            </p>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
