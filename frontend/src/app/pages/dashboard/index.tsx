import { ArrowRight, KeyRound, ListChevronsUpDown, Menu, Radio, Tags, Users } from "lucide-react";
import React, { useEffect, useState } from "react";
import { dashboardApi, type DashboardStats } from "@/app/api/dashboard.api";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { LocationWidget } from "@/app/pages/dashboard/components/LocationWidget";
import { Button } from "@/shared/components/ui/button";
import { Link } from "react-router-dom";
import { SecurityAlertsWidget } from "@/app/pages/dashboard/components/SecurityAlertsWidget";
import { DepartmentStatsWidget } from "@/app/pages/dashboard/components/DepartmentStatsWidget";
import { StatCard } from "@/app/pages/dashboard/components/StatCard";
import { OnlineUsersModal } from "@/app/pages/dashboard/components/OnlineUsersModal";
import { useOnlineUsers } from "@/shared/presence/hooks/useOnlineUsers";

export const Dashboard: React.FC = () => {
    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isOnlineModalOpen, setIsOnlineModalOpen] = useState(false);
    const onlineData = useOnlineUsers();
    // const { effectivePermissions } = usePermissions();

    useEffect(() => {
        loadStats();
    }, []);

    const loadStats = async () => {
        try {
            const data = await dashboardApi.getStats();
            setStats(data);
        } catch (error) {
            console.error("Error loading dashboard stats:", error);
        } finally {
            setIsLoading(false);
        }
    };


    return (
        <MainLayout>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6 mb-4">
                <StatCard
                    title="Total Users"
                    value={isLoading ? "..." : stats?.totalUsers || 0}
                    subtitle={`${stats?.activeUsers || 0} active`}
                    icon={<Users />}
                />

                <StatCard
                    title="Total Roles"
                    value={isLoading ? "..." : stats?.totalRoles || 0}
                    subtitle={`${stats?.activeRoles || 0} active`}
                    icon={<KeyRound />}
                />

                <StatCard
                    title="Total Menus"
                    value={isLoading ? "..." : stats?.totalMenus || 0}
                    subtitle={`${stats?.activeMenus || 0} active`}
                    icon={<Menu />}
                />

                <StatCard
                    title="Menu Items"
                    value={isLoading ? "..." : stats?.totalMenuItems || 0}
                    subtitle="Navigation items"
                    icon={<ListChevronsUpDown />}
                />

                <StatCard
                    title="Online Users"
                    value={onlineData.isLoading ? "..." : onlineData.totalOnline}
                    subtitle={`${onlineData.activeCount} active • ${onlineData.idleCount} idle`}
                    icon={<Radio />}
                    liveIndicator={true}
                    onClick={() => {
                        onlineData.refetch();
                        setIsOnlineModalOpen(true);
                    }}
                />
            </div>

            <div className="mb-6">
                <DepartmentStatsWidget />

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
