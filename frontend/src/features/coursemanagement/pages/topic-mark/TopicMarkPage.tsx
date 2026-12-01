import { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import {
  ArrowLeft,
  BookOpen,
  Users,
  Award,
  AlertOctagon,
  RefreshCw,
  Search,
  Filter,
} from "lucide-react";
import { topicMarkApi, topicMarkQueryKeys } from "../../api/topic-mark.api";
import { trainingClassApi } from "../../api/training-class.api";
import { TopicMarkTable } from "./components/TopicMarkTable";

export function TopicMarkPage() {
  const { classId: classIdParam, topicId: topicIdParam } = useParams<{
    classId: string;
    topicId?: string;
  }>();
  const navigate = useNavigate();

  const classId = classIdParam && /^\d+$/.test(classIdParam) ? Number(classIdParam) : 1;

  // Selected Topic state
  const [selectedTopicId, setSelectedTopicId] = useState<number | null>(
    topicIdParam && /^\d+$/.test(topicIdParam) ? Number(topicIdParam) : null
  );

  // Search and filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Query: Class details
  const { data: classDetail } = useQuery({
    queryKey: ["training-classes", "detail", classId],
    queryFn: () => trainingClassApi.getById(classId),
    enabled: classId > 0,
    retry: false,
  });

  // Query: Topics in this class
  const {
    data: topics = [],
    isLoading: isTopicsLoading,
  } = useQuery({
    queryKey: topicMarkQueryKeys.classTopics(classId),
    queryFn: () => topicMarkApi.getClassTopics(classId),
    enabled: classId > 0,
  });

  // Automatically select first topic if not set or invalid
  useEffect(() => {
    if (topics.length > 0) {
      if (!selectedTopicId || !topics.some((t) => t.topicId === selectedTopicId)) {
        setSelectedTopicId(topics[0].topicId);
      }
    }
  }, [topics, selectedTopicId]);

  // Query: Dynamic Gradebook for selected topic
  const {
    data: gradebook,
    isLoading: isGradebookLoading,
    isFetching: isGradebookFetching,
    refetch: refetchGradebook,
  } = useQuery({
    queryKey: topicMarkQueryKeys.gradebook(classId, selectedTopicId || 0),
    queryFn: () => topicMarkApi.getClassTopicMarks(classId, selectedTopicId!),
    enabled: classId > 0 && selectedTopicId !== null && selectedTopicId > 0,
  });

  const activeTopic = useMemo(() => {
    return topics.find((t) => t.topicId === selectedTopicId);
  }, [topics, selectedTopicId]);

  // Quick statistics calculation
  const stats = useMemo(() => {
    if (!gradebook?.rows) return { total: 0, passCount: 0, failCount: 0, passRate: 0 };
    const total = gradebook.rows.length;
    const failCount = gradebook.rows.filter(
      (r) => r.isGpaFailure || (r.totalTopicGpa !== null && r.totalTopicGpa < 6.0)
    ).length;
    const passCount = total - failCount;
    const passRate = total > 0 ? Math.round((passCount / total) * 100) : 0;
    return { total, passCount, failCount, passRate };
  }, [gradebook]);

  const classCode = classDetail?.code || `CLASS_${classId}`;

  return (
    <MainLayout
      pathName={{
        classes: "Classes",
        [classId.toString()]: classCode,
        "topic-marks": "Topic Marks",
      }}
    >
      <div className="w-full space-y-4 pb-8">
        {/* Top Header Card */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate(-1)}
                className="gap-1.5 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 p-0 h-auto cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </Button>
            </div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Topic Mark: {classCode}
              </h1>
              <Badge variant="outline" className="text-xs bg-slate-50 dark:bg-slate-800">
                FAMS M06
              </Badge>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage dynamic topic mark gradebooks and assessment schemes.
            </p>
          </div>
        </div>

        {/* Topic Selector (Smaller) & Stats Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Reduced Select Topic Div */}
          <div className="lg:col-span-4 p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Select Topic
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => refetchGradebook()}
                  disabled={isGradebookFetching}
                  className="h-6 w-6 p-0 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                  title="Refresh gradebook"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isGradebookFetching ? "animate-spin" : ""}`}
                  />
                </Button>
              </div>

              {isTopicsLoading ? (
                <div className="h-9 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />
              ) : topics.length === 0 ? (
                <div className="p-2 text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/30 rounded-lg">
                  No topics assigned to this training class.
                </div>
              ) : (
                <Select
                  value={selectedTopicId ? selectedTopicId.toString() : ""}
                  onValueChange={(val) => setSelectedTopicId(Number(val))}
                >
                  <SelectTrigger
                    id="select-topic-selector"
                    className="w-full h-9 rounded-lg border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 font-medium text-xs"
                  >
                    <SelectValue placeholder="Choose a Topic..." />
                  </SelectTrigger>
                  <SelectContent className="rounded-lg border-slate-200 dark:border-slate-800">
                    {topics.map((t) => (
                      <SelectItem
                        key={t.topicId}
                        value={t.topicId.toString()}
                        className="text-xs font-medium py-2"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                            {t.topicCode}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                            {t.topicName}
                          </span>
                          <Badge variant="secondary" className="text-[10px] ml-auto">
                            v{t.topicVersion}
                          </Badge>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {activeTopic && (
              <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500">
                <span className="truncate max-w-[220px] font-medium text-slate-700 dark:text-slate-300 text-[11px]">
                  {activeTopic.topicName}
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  Seq #{activeTopic.sequenceNo}
                </span>
              </div>
            )}
          </div>

          {/* Quick Stats Badges */}
          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs flex flex-col justify-between">
              <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-blue-500" />
                Enrolled
              </span>
              <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 mt-1">
                {stats.total}
              </div>
              <span className="text-[10px] text-slate-400">Trainees in class</span>
            </div>

            <div className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs flex flex-col justify-between">
              <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-orange-500" />
                Components
              </span>
              <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 mt-1">
                {gradebook?.columns?.length || 0}
              </div>
              <span className="text-[10px] text-slate-400">Assessment groups</span>
            </div>

            <div className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs flex flex-col justify-between">
              <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-emerald-500" />
                Passing Rate
              </span>
              <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                {stats.passRate}%
              </div>
              <span className="text-[10px] text-slate-400">{stats.passCount} passed</span>
            </div>

            <div className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs flex flex-col justify-between">
              <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <AlertOctagon className="w-3.5 h-3.5 text-rose-500" />
                GPA Failure
              </span>
              <div className="text-xl font-bold font-mono text-rose-600 dark:text-rose-400 mt-1">
                {stats.failCount}
              </div>
              <span className="text-[10px] text-slate-400">&lt; 6.0 GPA</span>
            </div>
          </div>
        </div>

        {/* Filter and Search Bar: Dropdown for status filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              id="input-search-trainee"
              placeholder="Filter by Trainee Name, Account, or Email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 text-xs rounded-lg border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-xs text-slate-500">Status:</span>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-32 h-9 text-xs rounded-lg border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
                <SelectValue placeholder="All" />
              </SelectTrigger>
              <SelectContent className="rounded-lg">
                <SelectItem value="ALL">All</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="PASSED">Passed</SelectItem>
                <SelectItem value="DROP_OUT">Drop Out</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Increased list size area with dedicated scroll bar when > 5 rows */}
        <TopicMarkTable
          columns={gradebook?.columns || []}
          rows={gradebook?.rows || []}
          isLoading={isGradebookLoading}
          searchQuery={searchQuery}
          statusFilter={statusFilter}
        />
      </div>
    </MainLayout>
  );
}
export default TopicMarkPage;
