import React, { useEffect, useState } from "react";
import { Building2, GraduationCap, Users, BookOpen, MapPin, Building } from "lucide-react";
import { dashboardApi, type DepartmentDashboardStats } from "@/app/api/dashboard.api";
import { departmentApi } from "@/features/usermanagement/api/department.api";
import type { DepartmentDTO } from "@/features/usermanagement/types";
import { HierarchySidebar } from "@/shared/components/hierarchy";
import { useQuery } from "@tanstack/react-query";

export const DepartmentStatsWidget: React.FC = () => {
    const [selectedDeptId, setSelectedDeptId] = useState<number | null>(null);
    const [stats, setStats] = useState<DepartmentDashboardStats | null>(null);
    const [isLoadingStats, setIsLoadingStats] = useState<boolean>(false);

    // 1. Fetch danh sách phòng ban thông qua departmentApi (chuẩn React Query)
    const { data: deptData, isLoading: deptLoading } = useQuery({
        queryKey: ["department-list-stats-widget"],
        queryFn: () => departmentApi.getPage({ page: 0, size: 500, sort: "name,asc" }),
    });

    const departments: DepartmentDTO[] = (deptData?.content ?? (deptData as any)?.items ?? []) as DepartmentDTO[];

    // Tự động chọn phòng ban đầu tiên khi load xong
    useEffect(() => {
        if (departments.length > 0 && selectedDeptId === null) {
            // Ưu tiên chọn Quality Assurance (ID: 4) hoặc phòng ban đầu tiên
            const defaultDept = departments.find((d) => Number(d.id) === 4) || departments[0];
            if (defaultDept && defaultDept.id) {
                setSelectedDeptId(Number(defaultDept.id));
            }
        }
    }, [departments, selectedDeptId]);

    // 2. Fetch thông số Stats khi selectedDeptId thay đổi
    useEffect(() => {
        if (selectedDeptId === null || typeof selectedDeptId !== "number") return;

        const fetchDeptStats = async () => {
            setIsLoadingStats(true);
            try {
                const response = await dashboardApi.getDepartmentStats(selectedDeptId);

                if (!response) {
                    setStats(null);
                    return;
                }

                // Type guard bóc tách vỏ bọc response an toàn
                const actualStats: DepartmentDashboardStats =
                    typeof response === "object" && "data" in response && response.data
                        ? (response.data as DepartmentDashboardStats)
                        : (response as DepartmentDashboardStats);

                setStats(actualStats);
            } catch (error) {
                console.error("❌ Lỗi khi gọi API stats:", error);
                setStats(null);
            } finally {
                setIsLoadingStats(false);
            }
        };

        fetchDeptStats();
    }, [selectedDeptId]);

    return (
        <div className="bg-white rounded-xl border shadow-xs p-6">
            {/* Header Widget */}
            <div className="flex items-center gap-2.5 mb-5 border-b border-gray-100 pb-4">
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                    <Building2 className="size-5" />
                </div>
                <div>
                    <h3 className="text-base font-semibold text-gray-900">Department Overview</h3>
                    <p className="text-xs text-gray-500">Select a department to view detailed statistics</p>
                </div>
            </div>

            {/* Layout Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                {/* Cột trái: HierarchySidebar dùng chung 100% với Department Management */}
                <div className="md:col-span-1 border-r border-gray-100 pr-0 md:pr-4 h-[380px] overflow-hidden flex flex-col">
                    <HierarchySidebar<DepartmentDTO>
                        title="Departments"
                        icon={Building}
                        count={departments.length}
                        searchPlaceholder="Search departments..."
                        items={departments}
                        getId={(d) => d.id!}
                        getParentId={(d) => d.parentDepartmentId}
                        getLabel={(d) => d.name || d.code || ""}
                        searchFilter={(d, term) =>
                            Boolean(
                                d.name?.toLowerCase().includes(term) ||
                                d.code?.toLowerCase().includes(term) ||
                                d.locationName?.toLowerCase().includes(term)
                            )
                        }
                        selectedId={selectedDeptId}
                        onSelect={(id) => setSelectedDeptId(id !== null ? Number(id) : null)}
                        renderBadge={(d) => {
                            const userCount = d.userCount ?? 0;
                            return (
                                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-muted text-muted-foreground shrink-0">
                                    {userCount}
                                </span>
                            );
                        }}
                        renderSubtext={(d) => (
                            <div className="flex items-center justify-between text-[11px] text-muted-foreground mt-0.5">
                                <span className="font-mono text-[10px]">{d.code}</span>
                                {d.locationName && (
                                    <span className="flex items-center gap-1 truncate max-w-[110px] text-[10px]">
                                        <MapPin className="h-2.5 w-2.5 shrink-0 text-muted-foreground/70" />
                                        <span className="truncate">{d.locationName}</span>
                                    </span>
                                )}
                            </div>
                        )}
                        loading={deptLoading}
                        emptyMessage="No departments found"
                    />
                </div>

                {/* Cột phải: Thẻ Thống Kê */}
                <div className="md:col-span-2 flex flex-col justify-between">
                    {isLoadingStats ? (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 animate-pulse py-4">
                            {[1, 2, 3].map((i) => (
                                <div key={i} className="h-24 bg-gray-100 rounded-xl"></div>
                            ))}
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between bg-gray-50 px-4 py-2.5 rounded-lg border border-gray-100">
                                <span className="text-xs text-gray-500 font-medium">Currently Viewing:</span>
                                <span className="text-xs font-bold text-indigo-600">
                                    {stats?.departmentName || "N/A"} (ID: #{selectedDeptId ?? "None"})
                                </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                {/* Classes */}
                                <div className="bg-blue-50/70 border border-blue-100 rounded-xl p-4 flex flex-col justify-between hover:shadow-md transition-shadow">
                                    <div className="flex items-center justify-between text-blue-600 mb-2">
                                        <span className="text-xs font-medium text-blue-700">Classes</span>
                                        <BookOpen className="size-4" />
                                    </div>
                                    <div className="text-2xl font-bold text-gray-900">
                                        {stats?.totalClasses ?? 0}
                                    </div>
                                </div>

                                {/* Trainees */}
                                <div className="bg-emerald-50/70 border border-emerald-100 rounded-xl p-4 flex flex-col justify-between hover:shadow-md transition-shadow">
                                    <div className="flex items-center justify-between text-emerald-600 mb-2">
                                        <span className="text-xs font-medium text-emerald-700">Trainees</span>
                                        <GraduationCap className="size-4" />
                                    </div>
                                    <div className="text-2xl font-bold text-gray-900">
                                        {stats?.totalTrainees ?? 0}
                                    </div>
                                </div>

                                {/* Instructors */}
                                <div className="bg-purple-50/70 border border-purple-100 rounded-xl p-4 flex flex-col justify-between hover:shadow-md transition-shadow">
                                    <div className="flex items-center justify-between text-purple-600 mb-2">
                                        <span className="text-xs font-medium text-purple-700">Instructors</span>
                                        <Users className="size-4" />
                                    </div>
                                    <div className="text-2xl font-bold text-gray-900">
                                        {stats?.totalInstructors ?? 0}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    <p className="text-[11px] text-gray-400 mt-4 text-right">
                        Click on any department on the left list to switch views.
                    </p>
                </div>

            </div>
        </div>
    );
};