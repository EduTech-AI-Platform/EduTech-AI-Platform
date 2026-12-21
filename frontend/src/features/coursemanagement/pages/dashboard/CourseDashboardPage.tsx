import React, { useCallback, useEffect, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import {
  LayoutDashboard,
  GraduationCap,
  BookOpen,
  Users,
} from "lucide-react";

import { courseDashboardApi } from "@/features/coursemanagement/api/course-dashboard.api";
import type {
  AlertsAndUpcomingResponse,
  ClassAnalyticsResponse,
  CourseDashboardFilterParams,
  CourseDashboardSummaryResponse,
  CurriculumAnalyticsResponse,
  TraineeAnalyticsResponse,
} from "@/features/coursemanagement/types/course-dashboard.types";

import { CourseDashboardFilterBar } from "./components/CourseDashboardFilterBar";
import { CourseKpiCards } from "./components/CourseKpiCards";
import { ClassStatusDonutChart } from "./components/ClassStatusDonutChart";
import { MonthlyClassTrendChart } from "./components/MonthlyClassTrendChart";
import { TechGroupClassBarChart } from "./components/TechGroupClassBarChart";
import { TimeAllocationRadarChart } from "./components/TimeAllocationRadarChart";
import { TechGroupTopicStatusChart } from "./components/TechGroupTopicStatusChart";
import { AssessmentWeightBarChart } from "./components/AssessmentWeightBarChart";
import { TraineeOutcomeDonutChart } from "./components/TraineeOutcomeDonutChart";
import { AttendanceBreakdownChart } from "./components/AttendanceBreakdownChart";
import { ClassCapacityBarChart } from "./components/ClassCapacityBarChart";
import { UpcomingClassesWidget } from "./components/UpcomingClassesWidget";
import { AtRiskAlertsWidget } from "./components/AtRiskAlertsWidget";
import { PendingTopicsWidget } from "./components/PendingTopicsWidget";
import { formatDashboardDateTime } from "@/features/coursemanagement/utils/dashboard-date.utils";

export const CourseDashboardPage: React.FC = () => {
  const [filters, setFilters] = useState<CourseDashboardFilterParams>({
    year: null,
    brandId: null,
    technicalGroupId: null,
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const [summary, setSummary] = useState<CourseDashboardSummaryResponse | null>(null);
  const [classAnalytics, setClassAnalytics] = useState<ClassAnalyticsResponse | null>(null);
  const [curriculumAnalytics, setCurriculumAnalytics] = useState<CurriculumAnalyticsResponse | null>(null);
  const [traineeAnalytics, setTraineeAnalytics] = useState<TraineeAnalyticsResponse | null>(null);
  const [alertsAndUpcoming, setAlertsAndUpcoming] = useState<AlertsAndUpcomingResponse | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [
        summaryRes,
        classRes,
        curriculumRes,
        traineeRes,
        alertsRes,
      ] = await Promise.allSettled([
        courseDashboardApi.getSummary(filters),
        courseDashboardApi.getClassAnalytics(filters),
        courseDashboardApi.getCurriculumAnalytics(filters.technicalGroupId),
        courseDashboardApi.getTraineeAnalytics(filters),
        courseDashboardApi.getAlertsAndUpcoming(filters.brandId, 6),
      ]);

      if (summaryRes.status === "fulfilled") setSummary(summaryRes.value);
      if (classRes.status === "fulfilled") setClassAnalytics(classRes.value);
      if (curriculumRes.status === "fulfilled") setCurriculumAnalytics(curriculumRes.value);
      if (traineeRes.status === "fulfilled") setTraineeAnalytics(traineeRes.value);
      if (alertsRes.status === "fulfilled") setAlertsAndUpcoming(alertsRes.value);

      setLastUpdated(new Date());
    } catch (err) {
      console.error("Failed to load course dashboard data:", err);
    } finally {
      setIsLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleResetFilters = () => {
    setFilters({
      year: null,
      brandId: null,
      technicalGroupId: null,
    });
  };

  return (
    <div className="flex-1 space-y-6 p-4 md:p-8 pt-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <LayoutDashboard className="w-7 h-7 text-primary" />
            Course Management Analytics
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Real-time executive KPIs, training class operations, curriculum time allocation, and trainee outcomes.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>Last updated:</span>
          <span className="font-mono font-medium text-foreground">
            {formatDashboardDateTime(lastUpdated)}
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <CourseDashboardFilterBar
        filters={filters}
        onFilterChange={setFilters}
        onReset={handleResetFilters}
        onRefresh={loadData}
        isLoading={isLoading}
      />

      {/* KPI Cards Row */}
      <CourseKpiCards summary={summary} isLoading={isLoading} />

      {/* Tabs */}
      <Tabs defaultValue="overview" className="w-full space-y-6">
        <TabsList className="grid grid-cols-2 md:grid-cols-4 w-full md:w-[600px] h-10 p-1">
          <TabsTrigger value="overview" className="text-xs flex items-center gap-1.5">
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span>Overview</span>
          </TabsTrigger>
          <TabsTrigger value="classes" className="text-xs flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Classes & Ops</span>
          </TabsTrigger>
          <TabsTrigger value="curriculum" className="text-xs flex items-center gap-1.5">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Curriculum</span>
          </TabsTrigger>
          <TabsTrigger value="trainees" className="text-xs flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            <span>Trainees & Att</span>
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: OVERVIEW */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5">
              <ClassStatusDonutChart
                data={classAnalytics?.classesByStatus || classAnalytics?.statusDistribution || []}
                isLoading={isLoading}
              />
            </div>
            <div className="lg:col-span-7">
              <MonthlyClassTrendChart
                data={classAnalytics?.monthlyTrends || []}
                year={filters.year}
                isLoading={isLoading}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <UpcomingClassesWidget
              data={alertsAndUpcoming?.upcomingClasses || []}
              isLoading={isLoading}
            />
            <AtRiskAlertsWidget
              data={alertsAndUpcoming?.atRiskClasses || []}
              isLoading={isLoading}
            />
          </div>
        </TabsContent>

        {/* TAB 2: CLASSES & OPERATIONS */}
        <TabsContent value="classes" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ClassStatusDonutChart
              data={classAnalytics?.classesByStatus || classAnalytics?.statusDistribution || []}
              isLoading={isLoading}
            />
            <TechGroupClassBarChart
              data={classAnalytics?.classesByTechGroup || classAnalytics?.byTechnicalGroup || []}
              isLoading={isLoading}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7">
              <MonthlyClassTrendChart
                data={classAnalytics?.monthlyTrends || []}
                year={filters.year}
                isLoading={isLoading}
              />
            </div>
            <div className="lg:col-span-5">
              <ClassCapacityBarChart
                data={traineeAnalytics?.capacityComparisons || traineeAnalytics?.capacityComparison || []}
                isLoading={isLoading}
              />
            </div>
          </div>

          <div>
            <UpcomingClassesWidget
              data={alertsAndUpcoming?.upcomingClasses || []}
              isLoading={isLoading}
            />
          </div>
        </TabsContent>

        {/* TAB 3: CURRICULUM & SYLLABUSES */}
        <TabsContent value="curriculum" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <TimeAllocationRadarChart
              data={curriculumAnalytics?.timeAllocations || curriculumAnalytics?.timeAllocationShare || []}
              isLoading={isLoading}
            />
            <TechGroupTopicStatusChart
              data={curriculumAnalytics?.topicStatusByTechGroup || []}
              isLoading={isLoading}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <AssessmentWeightBarChart
              data={curriculumAnalytics?.assessmentAverages || curriculumAnalytics?.assessmentWeightStats || []}
              isLoading={isLoading}
            />
            <PendingTopicsWidget
              data={alertsAndUpcoming?.pendingTopics || []}
              isLoading={isLoading}
            />
          </div>
        </TabsContent>

        {/* TAB 4: TRAINEES & ATTENDANCE */}
        <TabsContent value="trainees" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <TraineeOutcomeDonutChart
              data={traineeAnalytics?.outcomeBreakdown || traineeAnalytics?.outcomeDistribution || []}
              totalEnrollments={traineeAnalytics?.totalEnrollments}
              passedCount={traineeAnalytics?.passedCount}
              failedCount={traineeAnalytics?.failedCount}
              dropoutCount={traineeAnalytics?.dropoutCount}
              isLoading={isLoading}
            />
            <AttendanceBreakdownChart
              data={traineeAnalytics?.attendanceBreakdown || []}
              isLoading={isLoading}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7">
              <ClassCapacityBarChart
                data={traineeAnalytics?.capacityComparisons || traineeAnalytics?.capacityComparison || []}
                isLoading={isLoading}
              />
            </div>
            <div className="lg:col-span-5">
              <AtRiskAlertsWidget
                data={alertsAndUpcoming?.atRiskClasses || []}
                isLoading={isLoading}
              />
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};
