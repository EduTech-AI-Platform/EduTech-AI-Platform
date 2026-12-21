import axiosInstance from "@/shared/api/axios";

export interface DashboardStats {
    totalUsers: number;
    totalRoles: number;
    totalMenus: number;
    totalMenuItems: number;
    activeUsers: number;
    activeRoles: number;
    activeMenus: number;
}

export interface UserRoleStat {
    roleName: string;
    userCount: number;
}

export interface UserStatusStat {
    status: 'ACTIVE' | 'INVITED' | 'LOCKED' | 'SUSPENDED';
    count: number;
}

export interface MonthlyUserStat {
    month: string;
    trainees: number;
    instructors: number;
}

export interface DepartmentDashboardStats {
    departmentId: number;
    departmentName: string;
    totalClasses: number;
    totalTrainees: number;
    totalInstructors: number;
}

export interface AiInsightRequest {
    departmentName?: string;
    locationName?: string;
    totalClasses?: number;
    totalTrainees?: number;
    totalInstructors?: number;
    totalUsers?: number;
    year?: number | null;
    ongoingClasses?: number;
    pendingGrading?: number;
    attendanceRate?: number;
}

export interface AiInsightResponse {
    insight: string;
    source: "ai" | "fallback";
    generatedAt: string;
}

export interface EmailDeliveryStats {
    total: number;
    sent: number;
    retryQueue: number;
    failed: number;
    successRate: number;
}


export const dashboardApi = {
    getStats: async (): Promise<DashboardStats> => {
        const response = await axiosInstance.get<DashboardStats>("/dashboard/stats");
        return response.data;
    },

    getUserRoleStats: async (): Promise<UserRoleStat[]> => {
        const response = await axiosInstance.get<UserRoleStat[]>("/dashboard/user-roles");
        return response.data;
    },
    getUserStatusStats: async (): Promise<UserStatusStat[]> => {
        const response = await axiosInstance.get('/dashboard/user-status-stats');
        return response.data;
    },
    getMonthlyUserStats: async (): Promise<MonthlyUserStat[]> => {
        const response = await axiosInstance.get("/dashboard/monthly-user-stats");
        return response.data;
    },
    getDepartmentStats: async (departmentId: number): Promise<DepartmentDashboardStats> => {
        const res = await axiosInstance.get(`/dashboard/departments/${departmentId}/stats`);
        return res.data?.data || res.data;
    },
    getAiInsight: async (payload: AiInsightRequest): Promise<AiInsightResponse> => {
        const res = await axiosInstance.post("/dashboard/ai-insight", payload);
        return res.data?.data ?? res.data;
    },
    getEmailDeliveryStats: async (): Promise<EmailDeliveryStats> => {
        const res = await axiosInstance.get<EmailDeliveryStats>("/v1/email-delivery/stats");
        return res.data;
    },
};


