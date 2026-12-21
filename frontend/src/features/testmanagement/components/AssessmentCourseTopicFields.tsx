import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { courseTopicApi } from "../api/course_topic.api";
import type { AssessmentCourseTopicSelection, CourseTopic } from "../types/course_topic";
import { getAssessmentErrorMessage } from "../utils/assessment.utils";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import { Check, ChevronsUpDown, RefreshCw } from "lucide-react";

const topicLabel = (topic: CourseTopic) => `${topic.code} · ${topic.name} · v${topic.version}`;
const selectClassName = "h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm";

function courseLoadError(error: unknown, fallback: string) {
  const message = getAssessmentErrorMessage(error, fallback).trim();
  // Some monolith error responses carry the wrapper's generic success message.
  return /^(success|ok)$/i.test(message) ? fallback : message;
}

export function AssessmentCourseTopicFields({ value, onChange, readOnly = false, idPrefix = "course-link" }: {
  value: AssessmentCourseTopicSelection | null;
  onChange?: (value: AssessmentCourseTopicSelection | null) => void;
  readOnly?: boolean;
  idPrefix?: string;
}) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(0);
  const [topicOpen, setTopicOpen] = useState(false);
  const [lastSelectedTopic, setLastSelectedTopic] = useState<CourseTopic | null>(null);
  const topicId = value?.topicId;
  const typeId = value?.courseAssessmentTypeId;

  useEffect(() => {
    const timer = window.setTimeout(() => { setDebouncedSearch(search.trim()); setPage(0); }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const topics = useQuery({
    queryKey: ["course-topics", "options", debouncedSearch, page],
    queryFn: ({ signal }) => courseTopicApi.getPage(page, debouncedSearch, signal),
    enabled: value !== null && !readOnly, retry: false,
  });
  const selectedTopic = useQuery({
    queryKey: ["course-topics", "detail", topicId],
    queryFn: ({ signal }) => courseTopicApi.getById(topicId as number, signal),
    enabled: topicId != null, retry: false,
  });
  const scheme = useQuery({
    queryKey: ["course-topics", "assessment-scheme", topicId],
    queryFn: ({ signal }) => courseTopicApi.getAssessments(topicId as number, signal),
    enabled: topicId != null, retry: false,
  });
  const options = (topics.data?.content ?? []).filter(topic => topic.status === "ACTIVE" && topic.isActive);
  const typeOptions = (scheme.data ?? []).filter(row => row.topicId === topicId && row.isActive)
    .sort((a, b) => a.orderNo - b.orderNo);
  const currentType = scheme.data?.find(row => row.topicId === topicId && row.assessmentTypeId === typeId);
  const currentTopic = selectedTopic.data ?? options.find(topic => topic.id === topicId)
    ?? (lastSelectedTopic?.id === topicId ? lastSelectedTopic : null);
  const topicName = currentTopic ? topicLabel(currentTopic) : `Topic #${topicId}`;
  const searchingTopics = topics.isFetching || search.trim() !== debouncedSearch;
  const typeName = currentType ? currentType.assessmentTypeName : `Type #${typeId}`;
  const topicUnavailable = selectedTopic.data && (selectedTopic.data.status !== "ACTIVE" || !selectedTopic.data.isActive);
  const typeUnavailable = scheme.isSuccess && typeId != null
    && !typeOptions.some(row => row.assessmentTypeId === typeId);

  const errors = [
    { key: "topics", query: topics, enabled: !readOnly && value !== null && !topicOpen, fallback: "Unable to load Course topics. Check TOPIC_READ permission." },
    { key: "topic", query: selectedTopic, enabled: topicId != null, fallback: "Unable to load the linked Topic. Its ID is kept." },
    { key: "scheme", query: scheme, enabled: topicId != null, fallback: "Unable to load Course assessment types. Check TOPIC_ASSESSMENT_READ permission." },
  ];
  const activeQueries = [
    ...(!readOnly && value !== null ? [topics] : []),
    ...(topicId != null ? [selectedTopic, scheme] : []),
  ];
  const reloading = activeQueries.some(query => query.isFetching);
  const errorMessages = [...new Set(errors.filter(item => item.enabled && item.query.isError)
    .map(item => courseLoadError(item.query.error, item.fallback)))];

  return <section className="space-y-4 rounded-lg border p-4 sm:col-span-2" aria-label="Course topic link">
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        {!readOnly && <Switch id={`${idPrefix}-enabled`} checked={value !== null}
          onCheckedChange={checked => onChange?.(checked ? { topicId: null, courseAssessmentTypeId: null } : null)} />}
        <Label htmlFor={readOnly ? undefined : `${idPrefix}-enabled`}>Link to Course topic</Label>
      </div>
      {value !== null && <Button type="button" variant="outline" size="icon"
        title="Reload Course topics and assessment types" aria-label="Reload Course topics and assessment types"
        disabled={reloading} onClick={() => { void Promise.all(activeQueries.map(query => query.refetch())); }}>
        <RefreshCw className={`size-4 ${reloading ? "animate-spin" : ""}`} aria-hidden="true" />
      </Button>}
    </div>
    {value === null ? <p className="text-sm text-muted-foreground">Independent assessment. No Course topic is linked.</p>
      : readOnly ? <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <div><dt className="text-muted-foreground">Course topic</dt><dd className="mt-1 break-words">{topicId != null ? topicName : "Missing topic ID"}</dd></div>
        <div><dt className="text-muted-foreground">Course assessment type</dt><dd className="mt-1">{typeId != null ? typeName : "Missing type ID"}</dd></div>
      </dl> : <>
        <p className="text-xs text-muted-foreground">Choose an active Topic version and one of its configured assessment types. Content types are configured separately.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <Label htmlFor={`${idPrefix}-topic`}>Course topic</Label>
            <Popover open={topicOpen} onOpenChange={setTopicOpen}>
              <PopoverTrigger asChild>
                <Button id={`${idPrefix}-topic`} type="button" variant="outline" role="combobox"
                  aria-expanded={topicOpen} aria-required="true" aria-controls={`${idPrefix}-topics`}
                  className="h-10 w-full min-w-0 justify-between font-normal">
                  <span className="truncate text-left">{topicId != null ? topicName : "Select a Topic version"}</span>
                  <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" aria-hidden="true" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="p-2" style={{ width: "var(--radix-popover-trigger-width)" }}>
                <Input autoFocus id={`${idPrefix}-search`} value={search}
                  placeholder="Search code, name or version…" aria-label="Search Course topics"
                  onChange={event => { setSearch(event.target.value); setPage(0); }} />
                <div id={`${idPrefix}-topics`} role="listbox" aria-label="Course topics"
                  aria-busy={searchingTopics} className="mt-2 max-h-60 space-y-1 overflow-y-auto">
                  {searchingTopics ? <p role="status" className="px-2 py-3 text-sm text-muted-foreground">Searching…</p>
                    : topics.isError ? <p role="alert" className="px-2 py-3 text-sm text-destructive">
                      {courseLoadError(topics.error, "Unable to load Course topics. Use the reload button to try again.")}
                    </p>
                    : options.length ? options.map(topic => <button key={topic.id} type="button" role="option"
                      aria-selected={topic.id === topicId}
                      className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => {
                        setLastSelectedTopic(topic);
                        onChange?.({ topicId: topic.id, courseAssessmentTypeId: null });
                        setTopicOpen(false);
                        setSearch("");
                        setDebouncedSearch("");
                        setPage(0);
                      }}>
                      <Check className={`size-4 shrink-0 ${topic.id === topicId ? "opacity-100" : "opacity-0"}`} aria-hidden="true" />
                      <span className="break-words">{topicLabel(topic)}</span>
                    </button>) : <p className="px-2 py-3 text-sm text-muted-foreground">No matching active topics.</p>}
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 border-t pt-2 text-xs">
                  <Button type="button" variant="outline" size="sm" disabled={page === 0 || searchingTopics}
                    onClick={() => setPage(current => current - 1)}>Previous</Button>
                  <span>Page {page + 1} of {Math.max(1, topics.data?.totalPages ?? 1)}</span>
                  <Button type="button" variant="outline" size="sm"
                    disabled={!topics.isSuccess || searchingTopics || page + 1 >= topics.data.totalPages}
                    onClick={() => setPage(current => current + 1)}>Next</Button>
                </div>
              </PopoverContent>
            </Popover>
          </div>
          <div className="min-w-0 space-y-2">
            <Label htmlFor={`${idPrefix}-type`}>Course assessment type</Label>
            <select id={`${idPrefix}-type`} className={selectClassName} value={typeId ?? ""}
              required disabled={topicId == null || scheme.isFetching || scheme.isError}
              onChange={event => onChange?.({ topicId: topicId ?? null, courseAssessmentTypeId: event.target.value ? Number(event.target.value) : null })}>
              <option value="">{topicId == null ? "Choose a Topic first" : "Select a Course assessment type"}</option>
              {typeId != null && !typeOptions.some(row => row.assessmentTypeId === typeId) && <option value={typeId}>{typeName}</option>}
              {typeOptions.map(row => <option key={row.id} value={row.assessmentTypeId}>{row.assessmentTypeName}</option>)}
            </select>
            {topicId != null && scheme.isFetching && <p role="status" className="text-xs text-muted-foreground">Loading configured assessment types…</p>}
            {topicId != null && scheme.isSuccess && !typeOptions.length && <p className="text-xs text-amber-700">This Topic has no active assessment types. Choose another Topic or remove the link.</p>}
          </div>
        </div>
      </>}
    {value !== null && (topicUnavailable || typeUnavailable) && <p className="text-sm text-amber-700">
      This link is no longer available for new assessments. Choose an active Topic/type before publishing.
    </p>}
    {errorMessages.length > 0 && <div role="alert" className="space-y-1 text-sm text-destructive">
      {errorMessages.map(message => <p key={message}>{message}</p>)}
    </div>}
  </section>;
}
