import { useState, type FormEvent } from "react";
import axios from "axios";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { onlineCourseApi } from "@/features/coursemanagement/api";
import type { OnlineLesson } from "@/features/coursemanagement/types";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { auditApi, type AuditDifficulty, type AuditLanguage, type AuditQuestion, type AuditSet, type AuditSource } from "./audit-api";

function hasText(value: unknown): boolean {
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.some(hasText);
  if (value && typeof value === "object") return Object.values(value).some(hasText);
  return false;
}

function textLength(value: unknown): number {
  if (typeof value === "string") return value.trim().length;
  if (Array.isArray(value)) return value.reduce((sum, item) => sum + textLength(item), 0);
  if (value && typeof value === "object") return Object.values(value).reduce((sum, item) => sum + textLength(item), 0);
  return 0;
}

function estimateLessonContentLength(lesson: OnlineLesson): number {
  return textLength(lesson.summary)
    + (lesson.transcript ?? []).reduce((sum, cue) => sum + textLength(cue.text), 0)
    + (lesson.slides ?? []).reduce((sum, slide) => sum + [slide.title, slide.subtitle, slide.bullets, slide.narrationScript].reduce((s, f) => s + textLength(f), 0), 0)
    + (lesson.readingSections ?? []).reduce((sum, section) => sum + [section.heading, section.paragraphs, section.codeSnippet, section.callout].reduce((s, f) => s + textLength(f), 0), 0);
}

function hasLearningContent(lesson: OnlineLesson): boolean {
  return hasText(lesson.summary)
    || (lesson.transcript ?? []).some((cue) => hasText(cue.text))
    || (lesson.slides ?? []).some((slide) => [slide.title, slide.subtitle, slide.bullets, slide.narrationScript].some(hasText))
    || (lesson.readingSections ?? []).some((section) => [section.heading, section.paragraphs, section.codeSnippet, section.callout].some(hasText));
}

type DraftQuestion = AuditQuestion & { allowEmptySources?: boolean };

function toAuditQuestions(questions: DraftQuestion[]): AuditQuestion[] {
  return questions.map(({ question, suggestedAnswer, difficulty, sources }) => ({
    question,
    suggestedAnswer,
    difficulty,
    sources,
  }));
}

function sameSource(a: AuditSource, b: AuditSource): boolean {
  return a.moduleId === b.moduleId && a.lessonId === b.lessonId;
}

function SourcePicker({ index, sources, options, catalogLoaded, onChange }: {
  index: number; sources: AuditSource[]; options: AuditSource[]; catalogLoaded: boolean;
  onChange: (sources: AuditSource[]) => void;
}) {
  const unavailable = catalogLoaded ? sources.filter((source) => !options.some((option) => sameSource(source, option))) : [];
  return <div className="space-y-2 text-sm">
    <p className="font-medium">Lesson sources</p>
    {!sources.length ? <p>Chưa có nguồn</p> : sources.map((source) => <p key={`${source.moduleId}:${source.lessonId}`}>
      {source.moduleTitle} › {source.lessonTitle}{unavailable.some((item) => sameSource(source, item)) ? " (no longer available)" : ""}
    </p>)}
    {unavailable.map((source) => <button type="button" className="underline" key={`${source.moduleId}:${source.lessonId}`} onClick={() => onChange(sources.filter((item) => !sameSource(item, source)))}>Remove unavailable source: {source.lessonTitle}</button>)}
    {!catalogLoaded && <p>Lesson sources cannot currently be verified.</p>}
    {options.map((source) => <label key={`${source.moduleId}:${source.lessonId}`} className="flex items-center gap-2">
      <input type="checkbox" aria-label={`Use ${source.lessonTitle} (${source.moduleTitle}) as source for question ${index + 1}`}
        checked={sources.some((item) => sameSource(item, source))}
        onChange={(event) => onChange(event.target.checked ? [...sources, source] : sources.filter((item) => !sameSource(item, source)))} />
      Use {source.lessonTitle} ({source.moduleTitle})
    </label>)}
  </div>;
}

export default function AuditCoursePage() {
  const { hasPermission, user } = usePermissions();
  return <MainLayout pathName={{ "audit-course": "Audit Course" }}><AuditWorkspace key={user.email} identity={user.email ?? ""} canCreate={hasPermission("QUESTION_CREATE")} canUpdate={hasPermission("QUESTION_UPDATE")} canDelete={hasPermission("QUESTION_DELETE")} /></MainLayout>;
}

function AuditWorkspace({ identity, canCreate, canUpdate, canDelete }: { identity: string; canCreate: boolean; canUpdate: boolean; canDelete: boolean }) {
  const cache = useQueryClient();
  const sets = useQuery({ queryKey: ["course-audits", identity], queryFn: auditApi.list, enabled: Boolean(identity) });
  const courses = useQuery({ queryKey: ["audit-course-options", identity], queryFn: () => onlineCourseApi.getStudioCourses(), enabled: Boolean(identity) && canCreate });
  const [courseId, setCourseId] = useState("");
  const [moduleIds, setModuleIds] = useState<string[]>([]);
  const [lessonIds, setLessonIds] = useState<string[]>([]);
  const [count, setCount] = useState("3");
  const [difficulty, setDifficulty] = useState<AuditDifficulty>("MEDIUM");
  const [language, setLanguage] = useState<AuditLanguage>("VIETNAMESE");
  const [title, setTitle] = useState("");
  const [questions, setQuestions] = useState<DraftQuestion[] | null>(null);
  const [editing, setEditing] = useState<AuditSet | null>(null);
  const [requestId, setRequestId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const detailId = editing?.courseId ?? courseId;
  const detail = useQuery({ queryKey: ["audit-course-detail", identity, detailId], queryFn: () => onlineCourseApi.getStudioCourseDetail(detailId), enabled: Boolean(identity && detailId) && (canCreate || questions !== null) });
  const modules = detail.data?.modules ?? [];
  const usableModules = modules.filter((module) => (module.lessons ?? []).some(hasLearningContent));
  const availableSources: AuditSource[] = modules.flatMap((module) => (module.lessons ?? []).filter(hasLearningContent).map((lesson) => ({
    moduleId: String(module.id), moduleTitle: module.title, lessonId: String(lesson.id), lessonTitle: lesson.title,
  })));
  const selectableSources = editing
    ? availableSources
    : lessonIds.length > 0
      ? availableSources.filter((source) => lessonIds.includes(source.lessonId))
      : moduleIds.length > 0
        ? availableSources.filter((source) => moduleIds.includes(source.moduleId))
        : availableSources;
  const selectedContentLength = modules
    .filter((module) => moduleIds.includes(String(module.id)))
    .flatMap((module) => (module.lessons ?? []).filter(hasLearningContent))
    .filter((lesson) => lessonIds.length === 0 || lessonIds.includes(String(lesson.id)))
    .reduce((sum, lesson) => sum + estimateLessonContentLength(lesson), 0);
  const refresh = () => cache.invalidateQueries({ queryKey: ["course-audits", identity] });

  function startManual() {
    if (busy || !courseId || !usableModules.length) return;
    setError("");
    setNotice("");
    setEditing(null);
    setRequestId(crypto.randomUUID());
    setTitle(`${courses.data?.find((item) => String(item.id) === courseId)?.title ?? "Course"} Audit`);
    setQuestions([{ question: "", suggestedAnswer: "", difficulty, sources: [] }]);
  }

  function addQuestion() {
    if (busy || !questions || questions.length >= 100) return;
    setQuestions([...questions, { question: "", suggestedAnswer: "", difficulty, sources: [] }]);
  }

  async function generate(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!courseId || !moduleIds.length || !/^\d+$/.test(count) || Number(count) < 1 || Number(count) > 10) { setError("Choose a course and at least one module, then enter 1–10 questions."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const generated = await auditApi.generate({
        courseId,
        moduleIds,
        ...(lessonIds.length > 0 ? { lessonIds } : {}),
        count: Number(count),
        difficulty,
        outputLanguage: language,
      });
      setQuestions(generated.map((question) => ({ ...question, sources: question.sources ?? [] }))); setEditing(null); setRequestId(crypto.randomUUID());
      setTitle(`${courses.data?.find((item) => String(item.id) === courseId)?.title ?? "Course"} Audit`);
    } catch (cause) {
      const status = axios.isAxiosError(cause) ? cause.response?.status : undefined;
      if (status === 422) setError("Selected modules have no learning content or exceed the 12,000 character limit. Choose fewer modules with content.");
      else if (status === 401 || status === 403) setError("You do not have access to this course.");
      else if (status === 502) setError("The AI response or its lesson sources could not be validated. Please try again.");
      else setError("Unable to generate Audit questions. Check course access and AI configuration.");
    }
    finally { setBusy(false); }
  }

  async function save() {
    if (busy || !questions) return;
    if (!title.trim() || title.trim().length > 200 || !questions.length || questions.some((q) => !q.question.trim() || !q.suggestedAnswer.trim() || q.question.length > 10000 || q.suggestedAnswer.length > 10000 || (!q.allowEmptySources && !q.sources.length))) {
      setError("Enter a title and questions with suggested answers and lesson sources."); return;
    }
    setBusy(true); setError("");
    try {
      const payloadQuestions = toAuditQuestions(questions);
      if (editing) await auditApi.update({ ...editing, title: title.trim(), questions: payloadQuestions });
      else await auditApi.create({ requestId, courseId, title: title.trim(), questions: payloadQuestions });
      setQuestions(null); setEditing(null); setNotice("Audit set saved."); void refresh();
    } catch { setError("Unable to save the Audit set. Your changes remain available; reload if the set changed elsewhere."); }
    finally { setBusy(false); }
  }

  async function remove(set: AuditSet) {
    if (busy || !window.confirm(`Delete “${set.title}”?`)) return;
    setBusy(true); setError("");
    try { await auditApi.remove(set.id); void refresh(); setNotice("Audit set deleted."); }
    catch { setError("Unable to delete the Audit set."); }
    finally { setBusy(false); }
  }

  return <div className="mx-auto w-full max-w-5xl space-y-6 p-4 sm:p-6">
    <div><h1 className="text-2xl font-semibold">Audit Course</h1><p className="mt-1 text-sm text-muted-foreground">Create open-ended questions and suggested answers to assess course knowledge.</p></div>
    {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
    {canCreate && <form onSubmit={(event) => void generate(event)} className="space-y-4 rounded-lg border bg-card p-5"><fieldset disabled={busy || questions !== null} className="grid gap-4 sm:grid-cols-2">
      <div className="grid gap-2"><Label htmlFor="audit-course">Online course</Label><select id="audit-course" className="h-10 rounded-md border bg-background px-3" value={courseId} onChange={(e) => { setCourseId(e.target.value); setModuleIds([]); setLessonIds([]); }} required><option value="">Select a course</option>{courses.data?.map((course) => <option key={course.id} value={String(course.id)}>{course.title}</option>)}</select>{courses.isError && <p role="alert" className="text-sm text-destructive">Cannot load courses. Course Studio access is required.</p>}</div>
      {courseId && <fieldset className="grid gap-2 sm:col-span-2"><legend className="text-sm font-medium">Modules & lessons</legend>{detail.isLoading ? <p>Loading modules...</p> : detail.isError ? <p role="alert">Cannot load modules. Check course access.</p> : <>{!usableModules.length && <p>No modules contain learning content.</p>}{modules.map((module) => {
        const id = String(module.id);
        const usableLessons = (module.lessons ?? []).filter(hasLearningContent);
        const moduleLessonIds = new Set(usableLessons.map((lesson) => String(lesson.id)));
        const checked = moduleIds.includes(id);
        return <div key={id} className="space-y-1">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={checked} disabled={!usableLessons.length} onChange={(event) => {
            if (event.target.checked) { setModuleIds((current) => [...current, id]); }
            else {
              setModuleIds((current) => current.filter((item) => item !== id));
              setLessonIds((current) => current.filter((item) => !moduleLessonIds.has(item)));
            }
          }} />{module.title} ({usableLessons.length} lessons)</label>
          {checked && usableLessons.length > 0 && <div className="ml-6 space-y-1 border-l pl-3">{usableLessons.map((lesson) => {
            const lessonId = String(lesson.id);
            return <label key={lessonId} className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={lessonIds.includes(lessonId)} onChange={(event) => setLessonIds((current) => event.target.checked ? [...current, lessonId] : current.filter((item) => item !== lessonId))} />{lesson.title}</label>;
          })}</div>}
        </div>;
      })}{moduleIds.length > 0 && <p className={selectedContentLength > 12000 ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>Selected content: ~{selectedContentLength.toLocaleString()} / 12,000 chars{selectedContentLength > 12000 ? " — select specific lessons or fewer modules." : ""}</p>}</>}</fieldset>}
      <div className="grid gap-2"><Label htmlFor="audit-count">Number of questions (1–10)</Label><Input id="audit-count" type="number" min={1} max={10} step={1} value={count} onChange={(e) => setCount(e.target.value)} required /></div>
      <div className="grid gap-2"><Label htmlFor="audit-difficulty">Difficulty</Label><select id="audit-difficulty" className="h-10 rounded-md border bg-background px-3" value={difficulty} onChange={(e) => setDifficulty(e.target.value as AuditDifficulty)}><option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option></select></div>
      <div className="grid gap-2"><Label htmlFor="audit-language">Output language</Label><select id="audit-language" className="h-10 rounded-md border bg-background px-3" value={language} onChange={(e) => setLanguage(e.target.value as AuditLanguage)}><option value="VIETNAMESE">Vietnamese</option><option value="ENGLISH">English</option><option value="JAPANESE">Japanese</option></select></div>
    </fieldset><p className="text-sm text-muted-foreground">Course learning content is sent to Gemini when generating with AI. Questions are saved only after review.</p><div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy || questions !== null || courses.isError || detail.isLoading || detail.isError || !moduleIds.length}>{busy && !questions ? "Generating..." : "Generate questions"}</Button><Button type="button" variant="outline" disabled={busy || questions !== null || courses.isError || detail.isLoading || detail.isError || !courseId || !usableModules.length} onClick={startManual}>Create manually</Button></div></form>}
    {questions !== null && <section className="space-y-4 rounded-lg border bg-card p-5">
      <h2 className="text-xl font-semibold">{editing ? "Audit set" : "Review Audit questions"}</h2>
      <fieldset disabled={busy || (editing !== null && !canUpdate)} className="space-y-4">
        <div className="grid gap-2"><Label htmlFor="audit-title">Audit set name</Label><Input id="audit-title" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} /></div>
        {questions.map((item, index) => <article key={index} className="space-y-3 rounded-md border p-4">
          <div className="flex justify-between"><h3 className="font-semibold">Question {index + 1}</h3><Button type="button" variant="ghost" size="sm" onClick={() => setQuestions(questions.filter((_, i) => i !== index))}>Delete</Button></div>
          <label className="block space-y-1 text-sm">Question<Textarea aria-label={`Question ${index + 1}`} maxLength={10000} value={item.question} onChange={(e) => setQuestions(questions.map((q, i) => i === index ? { ...q, question: e.target.value } : q))} /></label>
          <label className="block space-y-1 text-sm">Suggested answer<Textarea aria-label={`Suggested answer ${index + 1}`} maxLength={10000} value={item.suggestedAnswer} onChange={(e) => setQuestions(questions.map((q, i) => i === index ? { ...q, suggestedAnswer: e.target.value } : q))} /></label>
          <label className="block space-y-1 text-sm">Difficulty<select aria-label={`Difficulty ${index + 1}`} className="h-10 w-full rounded-md border bg-background px-3" value={item.difficulty} onChange={(e) => setQuestions(questions.map((q, i) => i === index ? { ...q, difficulty: e.target.value as AuditDifficulty } : q))}><option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option></select></label>
          <SourcePicker index={index} sources={item.sources} options={selectableSources} catalogLoaded={Boolean(detail.data)} onChange={(sources) => setQuestions(questions.map((q, i) => i === index ? { ...q, sources } : q))} />
        </article>)}
      </fieldset>
      <div className="flex flex-wrap gap-2">{(!editing ? canCreate : canUpdate) && <><Button type="button" variant="outline" disabled={busy || questions.length >= 100} onClick={addQuestion}>Add question</Button><Button type="button" disabled={busy || !questions.length} onClick={() => void save()}>{busy ? "Saving..." : "Save Audit set"}</Button></>}<Button type="button" variant="outline" disabled={busy} onClick={() => { setQuestions(null); setEditing(null); setError(""); }}>Close</Button></div>
    </section>}
    <section className="space-y-3 rounded-lg border bg-card p-5"><h2 className="text-xl font-semibold">Saved Audit sets</h2>{sets.isLoading ? <p>Loading...</p> : sets.isError ? <p role="alert">Unable to load Audit sets.</p> : !sets.data?.length ? <p className="text-sm text-muted-foreground">No Audit sets yet.</p> : <ul className="divide-y">{sets.data.map((set) => <li key={set.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-medium">{set.title}</p><p className="text-sm text-muted-foreground">{set.courseTitle} · {set.questions.length} questions</p></div><div className="flex gap-2"><Button type="button" variant="outline" disabled={busy || questions !== null} onClick={() => { setEditing(set); setTitle(set.title); setQuestions(set.questions.map((question) => ({ ...question, sources: question.sources ?? [], allowEmptySources: !(question.sources?.length) }))); setError(""); }}>View / Edit</Button>{canDelete && <Button type="button" variant="ghost" disabled={busy || questions !== null} onClick={() => void remove(set)}>Delete</Button>}</div></li>)}</ul>}</section>
  </div>;
}
