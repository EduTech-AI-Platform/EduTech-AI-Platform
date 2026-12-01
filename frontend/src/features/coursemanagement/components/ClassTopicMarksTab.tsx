import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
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
import { RefreshCw, Search, Filter, BookOpen } from "lucide-react";
import { topicMarkApi, topicMarkQueryKeys } from "../api/topic-mark.api";
import { TopicMarkTable } from "../pages/topic-mark/components/TopicMarkTable";
import { TopicMarkDetailModal } from "../pages/topic-mark/components/TopicMarkDetailModal";
import type { AssessmentColumnDTO } from "../types/topic-mark.types";

interface ClassTopicMarksTabProps {
  classId: number;
  classCode: string;
  canEditMarks?: boolean;
}

export function ClassTopicMarksTab({
  classId,
  classCode: _classCode,
  canEditMarks = false,
}: ClassTopicMarksTabProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const topicIdParam = searchParams.get("topicId");

  const [selectedTopicId, setSelectedTopicId] = useState<number | null>(
    topicIdParam && /^\d+$/.test(topicIdParam) ? Number(topicIdParam) : null
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Detail Modal state
  const [selectedColumn, setSelectedColumn] = useState<AssessmentColumnDTO | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Query: Topics configured for this class
  const {
    data: topics = [],
    isLoading: isTopicsLoading,
  } = useQuery({
    queryKey: topicMarkQueryKeys.classTopics(classId),
    queryFn: () => topicMarkApi.getClassTopics(classId),
    enabled: classId > 0,
  });

  // Automatically select first topic if not chosen or not in list
  useEffect(() => {
    if (topics.length > 0) {
      if (!selectedTopicId || !topics.some((t) => t.topicId === selectedTopicId)) {
        const defaultTopicId = topics[0].topicId;
        setSelectedTopicId(defaultTopicId);
        setSearchParams((prev) => {
          const next = new URLSearchParams(prev);
          next.set("topicId", defaultTopicId.toString());
          return next;
        });
      }
    }
  }, [topics, selectedTopicId, setSearchParams]);

  // Handle changing topic
  const handleSelectTopic = (val: string) => {
    const nextTopicId = Number(val);
    setSelectedTopicId(nextTopicId);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("topicId", nextTopicId.toString());
      return next;
    });
  };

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

  return (
    <div className="space-y-4">
      {/* Topic Selector & Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border bg-card shadow-xs">
        {/* Left: Topic Selector */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-orange-500" />
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Topic:
            </span>
          </div>

          {isTopicsLoading ? (
            <div className="h-9 w-64 bg-muted rounded-lg animate-pulse" />
          ) : topics.length === 0 ? (
            <div className="p-2 text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/30 rounded-lg">
              No topics assigned to this training class.
            </div>
          ) : (
            <Select
              value={selectedTopicId ? selectedTopicId.toString() : ""}
              onValueChange={handleSelectTopic}
            >
              <SelectTrigger
                id="select-topic-selector"
                className="w-72 h-9 rounded-lg font-medium text-xs"
              >
                <SelectValue placeholder="Choose a Topic..." />
              </SelectTrigger>
              <SelectContent className="rounded-lg">
                {topics.map((t) => (
                  <SelectItem
                    key={t.topicId}
                    value={t.topicId.toString()}
                    className="text-xs font-medium py-2"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold">
                        {t.topicCode}
                      </span>
                      <span className="text-muted-foreground truncate max-w-[160px]">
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

          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetchGradebook()}
            disabled={isGradebookFetching}
            className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer"
            title="Refresh marks"
          >
            <RefreshCw
              className={`w-4 h-4 ${isGradebookFetching ? "animate-spin" : ""}`}
            />
          </Button>
        </div>

        {/* Right: Search & Status Filter */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="input-search-trainee-marks"
              placeholder="Filter trainees..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 text-xs rounded-lg"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-muted-foreground" />
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-32 h-9 text-xs rounded-lg">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent className="rounded-lg">
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="PASSED">Passed</SelectItem>
                <SelectItem value="DROPPED_OUT">Dropped Out</SelectItem>
                <SelectItem value="TRANSFERRED">Transferred</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Dynamic Marks Table */}
      <TopicMarkTable
        columns={gradebook?.columns || []}
        rows={gradebook?.rows || []}
        passingScore={gradebook?.passingScore ?? 6.0}
        isLoading={isGradebookLoading}
        searchQuery={searchQuery}
        statusFilter={statusFilter}
        canEditMarks={canEditMarks}
        onOpenColumnModal={(col) => {
          setSelectedColumn(col);
          setIsModalOpen(true);
        }}
      />

      {/* Detail Modal */}
      {selectedTopicId !== null && (
        <TopicMarkDetailModal
          open={isModalOpen}
          onOpenChange={setIsModalOpen}
          classId={classId}
          topicId={selectedTopicId}
          topicCode={activeTopic?.topicCode || gradebook?.topicCode || ""}
          column={selectedColumn}
          trainees={gradebook?.rows || []}
          canEditMarks={canEditMarks}
          onSaveSuccess={() => {
            void refetchGradebook();
          }}
        />
      )}
    </div>
  );
}
