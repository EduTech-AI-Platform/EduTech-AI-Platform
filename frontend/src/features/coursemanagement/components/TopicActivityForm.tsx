import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import axiosInstance from "@/shared/api/axios";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { Switch } from "@/shared/components/ui/switch";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import {
  getActiveDeliveryTypes, getActiveTrainingFormats, getActivityTopics, topicActivityQueryKeys,
} from "../api/topic-activity-lookups.api";
import { getTopicChapterTree } from "../api/topic-outline.api";
import type { TopicDetailDTO } from "../types/topic.types";
import type {
  TopicActivityDetailDTO, TopicActivityRequestDTO, TopicSessionDetailDTO,
} from "../types/topic-activity.types";

interface TopicActivityFormProps {
  initialValues?: TopicActivityDetailDTO;
  initialSession?: TopicSessionDetailDTO;
  pending: boolean;
  fieldErrors: Record<string, string[]>;
  onSubmit: (payload: TopicActivityRequestDTO, topicId: number) => void;
  onCancel: () => void;
}

export function TopicActivityForm({
  initialValues, initialSession, pending, fieldErrors, onSubmit, onCancel,
}: TopicActivityFormProps) {
  const [original] = useState(initialValues);
  const [topicId, setTopicId] = useState(String(initialSession?.topicId ?? ""));
  const [chapterId, setChapterId] = useState(String(initialSession?.chapterId ?? ""));
  const [form, setForm] = useState(() => ({
    sessionId: String(initialSession?.id ?? ""),
    orderNo: String(initialValues?.orderNo ?? ""),
    content: initialValues?.content ?? "",
    learningObjectives: initialValues?.learningObjectives ?? "",
    deliveryTypeId: String(initialValues?.deliveryTypeId ?? ""),
    trainingFormatId: String(initialValues?.trainingFormatId ?? ""),
    durationMinutes: String(initialValues?.durationMinutes ?? ""),
    materialsNote: initialValues?.materialsNote ?? "",
    isActive: initialValues?.isActive ?? true,
  }));
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [dismissedErrors, setDismissedErrors] = useState<Record<string, string[] | undefined>>({});
  const topics = useQuery({ queryKey: topicActivityQueryKeys.topics, queryFn: getActivityTopics });
  const deliveryTypes = useQuery({ queryKey: topicActivityQueryKeys.deliveryTypes, queryFn: getActiveDeliveryTypes });
  const trainingFormats = useQuery({ queryKey: topicActivityQueryKeys.trainingFormats, queryFn: getActiveTrainingFormats });
  const selectedTopic = useQuery({
    queryKey: ["topic-activity-topic", Number(topicId)],
    queryFn: async () => (await axiosInstance.get<TopicDetailDTO>(`/v1/topics/${topicId}`)).data,
    enabled: !!topicId,
  });
  const tree = useQuery({
    queryKey: topicActivityQueryKeys.chapterTree(Number(topicId)),
    queryFn: () => getTopicChapterTree(Number(topicId)),
    enabled: !!topicId,
  });
  const chapters = tree.data ?? [];
  const sessions = chapters.find((chapter) => String(chapter.id) === chapterId)?.sessions ?? [];
  const editable = selectedTopic.isSuccess && selectedTopic.data.id === Number(topicId);
  const availableTopics = [...(topics.data ?? [])];
  if (selectedTopic.data && !availableTopics.some((topic) => topic.id === selectedTopic.data.id)) {
    availableTopics.push(selectedTopic.data);
  }
  const deliveryOptions = (deliveryTypes.data ?? []).map((item) => ({ id: item.id, name: item.name }));
  if (original && !deliveryOptions.some((item) => item.id === original.deliveryTypeId)) {
    deliveryOptions.push({ id: original.deliveryTypeId, name: original.deliveryTypeName + " (inactive)" });
  }
  const trainingOptions = (trainingFormats.data ?? []).map((item) => ({ id: item.id, name: item.name }));
  if (original && !trainingOptions.some((item) => item.id === original.trainingFormatId)) {
    trainingOptions.push({ id: original.trainingFormatId, name: original.trainingFormatName + " (inactive)" });
  }
  const lookups = [
    { name: "Topics", query: topics },
    { name: "Delivery types", query: deliveryTypes },
    { name: "Training formats", query: trainingFormats },
    ...(topicId ? [{ name: "Selected topic", query: selectedTopic }, { name: "Chapters and sessions", query: tree }] : []),
  ];
  const loading = lookups.some(({ query }) => query.isPending);
  const failed = lookups.some(({ query }) => query.isError);
  const relationsValid =
    sessions.some((session) => String(session.id) === form.sessionId && session.topicId === Number(topicId)) &&
    chapters.some((chapter) => String(chapter.id) === chapterId && chapter.topicId === Number(topicId)) &&
    deliveryOptions.some((item) => String(item.id) === form.deliveryTypeId) &&
    trainingOptions.some((item) => String(item.id) === form.trainingFormatId);
  const canSave = editable && !loading && !failed && relationsValid && !pending;

  function clearError(field: string) {
    setErrors((previous) => ({ ...previous, [field]: [] }));
    setDismissedErrors((previous) => ({ ...previous, [field]: fieldErrors[field] }));
  }
  function messages(field: string) {
    return errors[field]?.length ? errors[field]
      : dismissedErrors[field] !== fieldErrors[field] ? fieldErrors[field] ?? [] : [];
  }
  function errorProps(field: string) {
    return {
      "aria-invalid": messages(field).length > 0,
      "aria-describedby": messages(field).length ? `${field}-error` : undefined,
    };
  }
  function errorText(field: string) {
    return messages(field).length > 0
      ? <p id={`${field}-error`} role="alert" className="text-sm text-destructive">{messages(field).join(" ")}</p>
      : null;
  }
  function change(field: keyof typeof form, value: string | boolean) {
    setForm((previous) => ({ ...previous, [field]: value }));
    clearError(field);
  }
  function selectField(
    field: string, label: string, value: string,
    options: { id: number | undefined; name: string; disabled?: boolean }[],
    onChange: (value: string) => void, disabled = false,
  ) {
    return (
      <div className="min-w-0 space-y-1.5">
        <Label htmlFor={field}>{label} <span className="text-destructive">*</span></Label>
        <Select value={value} onValueChange={onChange} disabled={disabled || pending}>
          <SelectTrigger id={field} className="w-full min-w-0" {...errorProps(field)}>
            <SelectValue placeholder={`Select ${label.toLowerCase()}`} />
          </SelectTrigger>
          <SelectContent position="popper" className="max-w-[calc(100vw-2rem)]">
            {options.filter((item) => item.id !== undefined).map((item) => (
              <SelectItem key={item.id} value={String(item.id)} disabled={item.disabled}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {options.length === 0 && <p className="text-sm text-muted-foreground">No {label.toLowerCase()} options available.</p>}
        {errorText(field)}
      </div>
    );
  }
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave) return;
    const validation: Record<string, string[]> = {};
    for (const field of ["orderNo", "durationMinutes"] as const) {
      const value = Number(form[field]);
      if (!form[field].trim() || !Number.isSafeInteger(value) || value <= 0 || value > 2147483647) {
        validation[field] = ["Enter a positive whole number up to 2147483647."];
      }
    }
    if (!form.content.trim()) validation.content = ["Content is required."];
    setErrors(validation);
    if (Object.keys(validation).length) return;
    onSubmit({
      sessionId: Number(form.sessionId), orderNo: Number(form.orderNo), content: form.content,
      learningObjectives: form.learningObjectives, deliveryTypeId: Number(form.deliveryTypeId),
      trainingFormatId: Number(form.trainingFormatId), durationMinutes: Number(form.durationMinutes),
      materialsNote: form.materialsNote, isActive: form.isActive,
    }, Number(topicId));
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Card className="border shadow-xs">
        <CardHeader className="border-b bg-muted/10 pb-4">
          <CardTitle className="text-xl font-bold"><h1>{original ? "Edit" : "Create"} Topic Activity</h1></CardTitle>
          <CardDescription>Choose a session in a topic and define the activity duration in minutes.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 pt-5">
          {lookups.map(({ name, query }) => query.isError ? (
            <div key={name} className="flex flex-wrap items-center gap-3">
              <p role="alert" className="text-sm text-destructive">Failed to load {name.toLowerCase()}.</p>
              <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>Retry {name.toLowerCase()}</Button>
            </div>
          ) : null)}
          {loading && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading activity options...</p>}
          <fieldset disabled={pending} className="space-y-5">
            <section className="space-y-4">
              <h2 className="font-semibold">Position</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {selectField("topicId", "Topic", topicId, availableTopics.map((topic) => ({
                  id: topic.id, name: `${topic.code} — ${topic.name} (${topic.version})`,
                })), (value) => {
                  setTopicId(value); setChapterId(""); change("sessionId", ""); clearError("topicId"); clearError("chapterId");
                }, topics.isPending || topics.isError)}
                {selectField("chapterId", "Chapter", chapterId, chapters.map((chapter) => ({
                  id: chapter.id, name: `${chapter.orderNo}. ${chapter.name}`,
                })), (value) => {
                  setChapterId(value); change("sessionId", ""); clearError("chapterId");
                }, !editable || tree.isPending || tree.isError)}
                {selectField("sessionId", "Session", form.sessionId, sessions.map((session) => ({
                  id: session.id, name: `Session ${session.sessionNo} — ${session.content}`,
                })), (value) => change("sessionId", value), !editable || !chapterId || tree.isPending || tree.isError)}
                <div className="space-y-1.5">
                  <Label htmlFor="orderNo">Order No <span className="text-destructive">*</span></Label>
                  <Input id="orderNo" type="number" min={1} max={2147483647} step={1} required value={form.orderNo}
                    {...errorProps("orderNo")} onChange={(event) => change("orderNo", event.target.value)} />
                  {errorText("orderNo")}
                </div>
              </div>
            </section>
            <section className="space-y-4">
              <h2 className="font-semibold">Content and objectives</h2>
              {(["content", "learningObjectives"] as const).map((field) => (
                <div key={field} className="space-y-1.5">
                  <Label htmlFor={field}>{field === "content" ? "Content *" : "Learning Objectives"}</Label>
                  <Textarea id={field} rows={4} required={field === "content"} value={form[field]}
                    {...errorProps(field)} onChange={(event) => change(field, event.target.value)} />
                  {errorText(field)}
                </div>
              ))}
            </section>
            <section className="space-y-4">
              <h2 className="font-semibold">Delivery and duration</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {selectField("deliveryTypeId", "Delivery Type", form.deliveryTypeId, deliveryOptions,
                  (value) => change("deliveryTypeId", value), deliveryTypes.isPending || deliveryTypes.isError)}
                {selectField("trainingFormatId", "Training Format", form.trainingFormatId, trainingOptions,
                  (value) => change("trainingFormatId", value), trainingFormats.isPending || trainingFormats.isError)}
                <div className="space-y-1.5">
                  <Label htmlFor="durationMinutes">Duration (minutes) <span className="text-destructive">*</span></Label>
                  <Input id="durationMinutes" type="number" min={1} max={2147483647} step={1} required value={form.durationMinutes}
                    {...errorProps("durationMinutes")} onChange={(event) => change("durationMinutes", event.target.value)} />
                  {errorText("durationMinutes")}
                </div>
              </div>
            </section>
            <div className="space-y-1.5">
              <Label htmlFor="materialsNote">Training Materials / Logistics &amp; General Notes</Label>
              <Textarea id="materialsNote" rows={4} value={form.materialsNote} {...errorProps("materialsNote")}
                onChange={(event) => change("materialsNote", event.target.value)} />
              {errorText("materialsNote")}
            </div>
            <div className="flex items-center gap-3">
              <Switch id="isActive" checked={form.isActive} disabled={pending}
                onCheckedChange={(value) => change("isActive", value)} />
              <Label htmlFor="isActive">Active</Label>
            </div>
            {errorText("isActive")}
          </fieldset>
        </CardContent>
        <CardFooter className="flex flex-wrap justify-end gap-3 border-t bg-muted/5 py-4">
          <Button type="button" variant="outline" disabled={pending} onClick={onCancel}><ArrowLeft className="h-4 w-4" /> Cancel</Button>
          <Button type="submit" disabled={!canSave}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {pending ? "Saving..." : "Save Activity"}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
