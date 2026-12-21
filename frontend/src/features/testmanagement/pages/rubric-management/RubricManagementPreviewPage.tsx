import { javaInterviewStandard } from "./javaInterviewStandards";
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Archive, ArrowLeft, Check, CheckCircle2, ChevronLeft, ChevronRight, Copy, Eye, FileText, History, Pencil, Plus, Search, Share2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { ReviewStitchLayout } from "../../components/peer-review/ReviewStitchLayout";
import { useRoleSwitch } from "@/shared/auth/context/RoleSwitchContext";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { createRubricHttpGateway, type RubricGateway } from "../../api/rubric_http.api";
import { extractQuestionRubricError } from "../../api/question_rubric_http.api";
import { INTERVIEW_TARGET_LEVELS, type InterviewTargetLevel } from "../../utils/interview_target_levels";
import { CriterionListEditor } from "../../components/rubric/CriterionListEditor";
import { CriteriaPreview, RubricAiPreviewDialog, ScoringSummary } from "./RubricPreviewPanels";
import { criteriaLabel, criterionColour, criterionErrors, kindLabel, loadPreviewRubrics, points, PREVIEW_STORAGE, type Criterion, type PreviewRubric, type RubricKind, type RubricVersion } from "./rubric-preview.data";
import type { RubricGenerationInput } from "../question-rubric/question-rubric-preview.data";
import { useAuth } from "@/shared/auth/context/AuthContext";
import { tokenClaims } from "../../utils/token_claims";

const PREVIEW_ROOT = "/preview/rubrics";
const LIVE_ROOT = "/rubrics";
const primary = "bg-[#1e40af] text-white hover:bg-blue-900";
const surface = "rounded-xl border border-slate-200 bg-white p-5 sm:p-6";
const dateLabel = (value: string) => new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${value}T12:00:00`));
/** "You" khi người đang đăng nhập tạo version này; còn lại giữ nhãn từ server. */
// API chỉ trả id người tạo, chưa có tên: hiện "You" hoặc "Another author" thay cho "User #5".
const authorLabel = (version: RubricVersion, currentUserId?: number) => currentUserId === undefined || version.authorId === undefined ? version.author
  : version.authorId === currentUserId ? "You" : "Another author";
function KindBadge({ kind }: { kind?: RubricKind }) { return kind === "INTERVIEW" ? <span className="inline-flex rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-800">Interview</span> : null; }
function Status({ archived }: { archived: boolean }) { return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${archived ? "bg-slate-100 text-slate-600" : "bg-emerald-50 text-emerald-800"}`}>{archived ? "Archived" : "Available"}</span>; }

interface ContentProps {
  isAdmin?: boolean;
  gateway?: RubricGateway;
  root?: string;
  /** Tên vai trò hiển thị trên banner, ví dụ "Instructor". */
  roleLabel?: string;
  currentUserId?: number;
  /** Tài khoản không thuộc department nào: server sẽ từ chối tạo rubric. */
  departmentMissing?: boolean;
}

export function RubricManagementPreviewContent({ isAdmin = false, gateway, root = PREVIEW_ROOT, roleLabel, currentUserId, departmentMissing = false }: ContentProps) {
  const live = !!gateway?.live;
  const archivable = !gateway || gateway.supportsArchive;
  const [rubrics, setRubrics] = useState<PreviewRubric[]>(() => gateway ? [] : loadPreviewRubrics());
  const [loading, setLoading] = useState(!!gateway);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [storageError, setStorageError] = useState(false);
  const [archive, setArchive] = useState<PreviewRubric>();
  const navigate = useNavigate();
  const location = useLocation();
  const { rubricId } = useParams();
  const [searchParams] = useSearchParams();
  const interviewOnly = searchParams.get("kind") === "INTERVIEW";
  const openRubric = (path: string) => {
    const suffix = searchParams.get("kind") === "INTERVIEW" ? (path.includes("?") ? "&kind=INTERVIEW" : "?kind=INTERVIEW") : "";
    navigate(path + suffix);
  };
  const focusedRubricId = rubricId ?? searchParams.get("duplicate");
  const selected = rubrics.find(item => item.id === rubricId);
  const duplicate = rubrics.find(item => item.id === searchParams.get("duplicate"));
  const creating = location.pathname.endsWith("/create");
  const editing = location.pathname.endsWith("/edit");
  // Rubric thuộc department: tài khoản chưa có department chỉ xem, không sửa (cùng quy tắc với nút Create).
  const canEdit = (item: PreviewRubric) => !(live && departmentMissing) && (isAdmin || item.owner === "me");
  const reload = useCallback(async () => {
    if (!gateway) return;
    setLoading(true);
    setLoadError("");
    try {
      if (focusedRubricId && gateway.get) setRubrics([await gateway.get(focusedRubricId)]);
      else if (creating && interviewOnly && !focusedRubricId) setRubrics([]);
      else setRubrics(interviewOnly ? await gateway.list("INTERVIEW", true) : await gateway.list());
    }
    catch (error) { setLoadError(extractQuestionRubricError(error)); }
    finally { setLoading(false); }
  }, [gateway, focusedRubricId, creating, interviewOnly]);
  useEffect(() => { void reload(); }, [reload]);
  function store(next: PreviewRubric[]) {
    setRubrics(next);
    if (gateway) return;
    try { sessionStorage.setItem(PREVIEW_STORAGE, JSON.stringify(next)); setStorageError(false); }
    catch { setStorageError(true); }
  }
  async function save(version: Omit<RubricVersion, "number" | "date" | "author">) {
    const existing = editing ? selected : undefined;
    if (existing && (!canEdit(existing) || existing.archived)) return;
    if (gateway) {
      setSaving(true);
      try {
        const item = await gateway.save(existing, version);
        store(existing ? rubrics.map(row => row.id === item.id ? item : row) : [item, ...rubrics]);
        setNotice(existing ? `Version ${item.versions[0].number} saved. Existing versions are unchanged.` : "Rubric created.");
        openRubric(`${root}/${item.id}`);
      } catch (error) {
        toast.error(extractQuestionRubricError(error));
        throw error;
      } finally { setSaving(false); }
      return;
    }
    const now = new Date().toISOString().slice(0, 10);
    const item: PreviewRubric = existing ? { ...existing, versions: [{ ...version, number: existing.versions[0].number + 1, date: now, author: "Robert Nguyen" }, ...existing.versions] }
      : { id: crypto.randomUUID(), owner: "me", shared: false, archived: false, kind: version.kind ?? "ASSESSMENT", usage: [], versions: [{ ...version, number: 1, date: now, author: "Robert Nguyen" }] };
    store(existing ? rubrics.map(row => row.id === item.id ? item : row) : [item, ...rubrics]);
    setNotice(existing ? "New version saved in this preview session. Existing versions are unchanged." : "Rubric created in this preview session.");
    openRubric(`${root}/${item.id}`);
  }
  async function toggleArchive() {
    if (!archive || !canEdit(archive)) return;
    const target = archive;
    if (!gateway) {
      store(rubrics.map(item => item.id === target.id ? { ...item, archived: !item.archived } : item));
      setNotice(target.archived ? "Rubric restored in this preview." : "Rubric archived in this preview. Version history is preserved.");
      setArchive(undefined);
      return;
    }
    const change = target.archived ? gateway.restore : gateway.archive;
    if (!change) return;
    setSaving(true);
    try {
      const item = await change(target);
      store(rubrics.map(row => row.id === item.id ? item : row));
      setNotice(target.archived ? "Rubric restored." : "Rubric archived. Version history is preserved and existing questions keep their version.");
      setArchive(undefined);
    } catch (error) {
      // Thường là 409 vì người khác đã đổi trạng thái: tải lại để hiển thị trạng thái thật.
      toast.error(extractQuestionRubricError(error));
      setArchive(undefined);
      void reload();
    } finally { setSaving(false); }
  }
  if (loading) return <div className="mx-auto max-w-[1440px] py-7"><p role="status" className={`${surface} text-sm text-slate-600`}>Loading rubrics…</p></div>;
  if (loadError) return <div className="mx-auto max-w-[1440px] py-7"><div role="alert" className={`${surface} space-y-4`}><h1 className="text-xl font-semibold">Could not load rubrics</h1><p className="text-sm text-slate-600">{loadError}</p><Button onClick={() => void reload()}>Try again</Button></div></div>;
  return <div className="mx-auto max-w-[1440px] space-y-6 py-7 text-[#0b1c30]">
    {live ? <p className="flex flex-wrap items-center gap-2 text-xs text-slate-500"><span className="rounded-full bg-blue-50 px-2.5 py-1 font-semibold text-blue-900">{roleLabel ?? (isAdmin ? "Admin" : "Teacher")} workspace</span>Saving a rubric creates a new version; questions and reviews keep the version they were assigned.{archivable ? "" : " Archiving is not available yet."}</p>
      : <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-xs text-blue-900"><span><strong>UI preview</strong> · Sample data only. Changes stay in this browser tab; no API or AI requests are sent.</span><span className="font-semibold">{roleLabel ?? (isAdmin ? "Admin" : "Teacher")} workspace</span></div>}
    {live && departmentMissing && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Your account has no department. Rubrics belong to a department, so you can view them but not create or duplicate them. Ask an administrator to assign your department.</p>}
    {storageError && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Session storage is unavailable. Changes will be lost when this page reloads.</p>}
    {notice && <div role="status" className="flex items-center justify-between gap-3 rounded-lg border border-emerald-100 bg-emerald-50 p-3 text-sm text-emerald-900"><span>{notice}</span><Button size="sm" variant="ghost" onClick={() => setNotice("")}>Dismiss</Button></div>}
    {(creating || editing) ? editing && (!selected || !canEdit(selected) || selected.archived) ? <div className={surface}><h1 className="text-xl font-semibold">Rubric unavailable for editing</h1><p className="my-4 text-sm text-slate-600">Archived and shared rubrics are read-only in this workspace. Duplicate an accessible rubric to create your own.</p><Button onClick={() => openRubric(root)}>Back to rubrics</Button></div>
      : <RubricEditor key={`${location.pathname}${location.search}`} original={editing ? selected?.versions[0] : duplicate?.versions[0]} kind={editing ? selected?.kind : duplicate?.kind ?? (searchParams.get("kind") === "INTERVIEW" ? "INTERVIEW" : undefined)} editing={editing} saving={saving} live={live} onGenerate={gateway?.generate} onCancel={() => openRubric(selected ? `${root}/${selected.id}` : root)} onSave={save} />
      : rubricId ? selected ? <RubricDetails key={selected.id} rubric={selected} editable={canEdit(selected)} archivable={archivable} live={live} canCreate={!departmentMissing} currentUserId={currentUserId} loadUsage={gateway?.usage} onBack={() => { setNotice(""); openRubric(root); }} onEdit={() => openRubric(`${root}/${selected.id}/edit`)} onDuplicate={() => openRubric(`${root}/create?duplicate=${selected.id}`)} onArchive={() => setArchive(selected)} />
      : <div className={surface}><h1 className="text-xl font-semibold">Rubric not found</h1><p className="my-4 text-sm text-slate-500">This preview item may have been created in a different browser tab.</p><Button onClick={() => openRubric(root)}>Back to rubrics</Button></div>
      : <RubricList key={searchParams.get("kind")} rubrics={rubrics} isAdmin={isAdmin} archivable={archivable} live={live} canCreate={!(live && departmentMissing)} currentUserId={currentUserId} onView={item => openRubric(`${root}/${item.id}`)} onCreate={() => openRubric(`${root}/create`)} onEdit={item => openRubric(`${root}/${item.id}/edit`)} onDuplicate={item => openRubric(`${root}/create?duplicate=${item.id}`)} onArchive={setArchive} />}
    <Dialog open={!!archive} onOpenChange={open => { if (!open) setArchive(undefined); }}><DialogContent><DialogHeader><DialogTitle>{archive?.archived ? "Restore rubric?" : "Archive rubric?"}</DialogTitle><DialogDescription>{archive?.archived ? live ? "This rubric will be available for new selections again." : "This rubric will be available for new selections in the preview." : "This rubric will no longer be available for new selections. Existing questions and review history remain unchanged."}</DialogDescription></DialogHeader><p className="text-sm font-semibold">{archive?.versions[0].title}</p><DialogFooter><Button variant="outline" onClick={() => setArchive(undefined)}>Cancel</Button><Button className={primary} disabled={saving} onClick={() => void toggleArchive()}>{archive?.archived ? "Restore rubric" : "Archive rubric"}</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}

/** true dưới 768px: danh sách chuyển từ bảng sang thẻ. */
function useNarrowScreen() {
  const query = "(max-width: 767px)";
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(query).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(query);
    const change = () => setNarrow(media.matches);
    media.addEventListener?.("change", change);
    return () => media.removeEventListener?.("change", change);
  }, []);
  return narrow;
}

function RubricList({ rubrics, isAdmin, archivable, live, canCreate, currentUserId, onView, onCreate, onEdit, onDuplicate, onArchive }: { rubrics: PreviewRubric[]; isAdmin: boolean; archivable: boolean; live: boolean; canCreate: boolean; currentUserId?: number; onView: (item: PreviewRubric) => void; onCreate: () => void; onEdit: (item: PreviewRubric) => void; onDuplicate: (item: PreviewRubric) => void; onArchive: (item: PreviewRubric) => void }) {
  const [search, setSearch] = useState("");
  const [ownership, setOwnership] = useState("all");
  const [status, setStatus] = useState("available");
  const [params] = useSearchParams();
  const [kind, setKind] = useState(params.get("kind") === "INTERVIEW" ? "INTERVIEW" : "all");
  const [page, setPage] = useState(0);
  const narrow = useNarrowScreen();
  // Rubric của mình: người tạo bản đầu tiên là người đang đăng nhập (dữ liệu mẫu không có id người tạo thì theo owner).
  const isMine = (item: PreviewRubric) => { const author = item.versions[item.versions.length - 1].authorId; return currentUserId !== undefined && author !== undefined ? author === currentUserId : item.owner === "me"; };
  const filtered = rubrics.filter(item => (kind === "all" || (item.kind ?? "ASSESSMENT") === kind) && (status === "all" || item.archived === (status === "archived")) && (ownership === "all" || (ownership === "mine" ? isMine(item) : item.shared)) && `${item.versions[0].title} ${item.versions[0].description}`.toLowerCase().includes(search.toLowerCase()));
  const pages = Math.max(1, Math.ceil(filtered.length / 5));
  const currentPage = Math.min(page, pages - 1);
  const visible = filtered.slice(currentPage * 5, currentPage * 5 + 5);
  const archivedCount = rubrics.filter(item => item.archived).length;
  const counts = [
    { label: `${rubrics.length - archivedCount} available`, active: status === "available" && ownership === "all", apply: () => { setStatus("available"); setOwnership("all"); } },
    { label: `${archivedCount} archived`, active: status === "archived", apply: () => { setStatus("archived"); setOwnership("all"); } },
    { label: `${rubrics.filter(isMine).length} mine`, active: ownership === "mine", apply: () => { setStatus("all"); setOwnership("mine"); } },
    { label: `${rubrics.filter(item => item.shared).length} shared`, active: ownership === "shared", apply: () => { setStatus("all"); setOwnership("shared"); } },
  ];
  // Dữ liệu mẫu không có usageCount: đếm theo danh sách usage mẫu.
  const usageCountOf = (item: PreviewRubric) => item.usageCount ?? (live ? undefined : item.usage.length);
  const usedBy = (item: PreviewRubric) => { const count = usageCountOf(item); return count === undefined ? "—" : count === 0 ? "Not used" : `Used by ${count} question${count === 1 ? "" : "s"}`; };
  const actions = (item: PreviewRubric) => { const title = item.versions[0].title; return <div className="flex gap-1">
    <Button size="icon-sm" variant="ghost" aria-label={`View ${title}`} title="View details" onClick={() => onView(item)}><Eye className="size-4" /></Button>
    <Button size="icon-sm" variant="ghost" aria-label={`Edit ${title}`} title={!canCreate ? "Your account needs a department to edit rubrics" : item.archived ? "Restore before editing" : !isAdmin && item.owner !== "me" ? "Duplicate this shared rubric to edit your own copy" : "Edit"} disabled={!canCreate || item.archived || (!isAdmin && item.owner !== "me")} onClick={() => onEdit(item)}><Pencil className="size-4" /></Button>
    <Button size="icon-sm" variant="ghost" aria-label={`Duplicate ${title}`} title="Duplicate" disabled={!canCreate} onClick={() => onDuplicate(item)}><Copy className="size-4" /></Button>
    <Button size="icon-sm" variant="ghost" aria-label={`${item.archived ? "Restore" : "Archive"} ${title}`} title={item.archived ? "Restore" : "Archive"} disabled={!canCreate || !archivable || (!isAdmin && item.owner !== "me")} onClick={() => onArchive(item)}><Archive className="size-4" /></Button>
  </div>; };
  const titleBlock = (item: PreviewRubric) => { const version = item.versions[0]; return <>
    <span className="flex flex-wrap items-center gap-2"><button className="text-left text-base font-semibold text-[#00288e] hover:underline" onClick={() => onView(item)}>{version.title}</button><KindBadge kind={item.kind} /></span>
    {version.description && <p className="mt-1 line-clamp-1 text-xs text-slate-500">{version.description}</p>}
    {(item.archived || item.shared || status === "all") && <div className="mt-2 flex items-center gap-2">{(item.archived || status === "all") && <Status archived={item.archived} />}{item.shared && <span className="text-xs text-slate-500">Shared</span>}</div>}
  </>; };
  return <>
    <div className="flex flex-wrap items-end justify-between gap-5"><div><p className="mb-2 text-xs font-semibold uppercase tracking-wider text-blue-800">{kind === "INTERVIEW" ? "Interview Management / Rubrics" : "Question management / Rubrics"}</p><h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Rubric management</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">{kind === "INTERVIEW" ? "Define a shared target level and evidence for each interview skill." : "Create and maintain reusable grading criteria for essay and coding questions."}</p></div><Button className={`${primary} h-11 w-full sm:w-auto`} disabled={!canCreate} onClick={onCreate}><Plus />Create rubric</Button></div>
    <div className={`${surface} space-y-4`}>
      <div className="flex flex-wrap gap-3"><div className="relative min-w-0 flex-1 basis-full sm:basis-56"><Search className="absolute left-3 top-3 size-4 text-slate-500" /><Input aria-label="Search rubrics" placeholder="Search by rubric name or description…" className="h-10 pl-10" value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} /></div>
        <select aria-label="Ownership" className="min-w-0 flex-1 rounded-md border border-slate-200 bg-[#f8f9ff] px-3 py-2 text-sm sm:flex-none" value={ownership} onChange={event => { setOwnership(event.target.value); setPage(0); }}><option value="all">Ownership: All accessible</option><option value="mine">My rubrics</option><option value="shared">Shared rubrics</option></select>
        <select aria-label="Status" className="min-w-0 flex-1 rounded-md border border-slate-200 bg-[#f8f9ff] px-3 py-2 text-sm sm:flex-none" value={status} onChange={event => { setStatus(event.target.value); setPage(0); }}><option value="available">{`Status: Available (${rubrics.length - archivedCount})`}</option><option value="archived">{`Archived (${archivedCount})`}</option><option value="all">{`All statuses (${rubrics.length})`}</option></select>
        {params.get("kind") !== "INTERVIEW" && <select aria-label="Type" className="min-w-0 flex-1 rounded-md border border-slate-200 bg-[#f8f9ff] px-3 py-2 text-sm sm:flex-none" value={kind} onChange={event => { setKind(event.target.value); setPage(0); }}><option value="all">Type: All</option><option value="ASSESSMENT">Grading</option><option value="INTERVIEW">Interview</option></select>}</div>
      <div className="flex flex-wrap items-center justify-between gap-3"><p aria-label="Rubric counts" className="flex flex-wrap gap-2 text-xs">{counts.map(count => <button type="button" key={count.label} aria-pressed={count.active} className={`rounded-full px-2.5 py-1 transition-colors ${count.active ? "bg-blue-800 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`} onClick={() => { count.apply(); setPage(0); }}>{count.label}</button>)}</p><div className="flex items-center gap-3"><p className="text-xs text-slate-500">Showing {filtered.length} rubrics</p><Button variant="ghost" size="sm" onClick={() => { setSearch(""); setOwnership("all"); setStatus("available"); setPage(0); }}>Clear filters</Button></div></div>
    </div>
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      {narrow ? <ul aria-label="Rubrics" className="divide-y divide-slate-100">{visible.map(item => { const version = item.versions[0]; return <li key={item.id} className="space-y-3 p-4">
        <div className="min-w-0">{titleBlock(item)}</div>
        <p className="text-xs text-slate-500">{criteriaLabel(version.criteria.length)} · {usedBy(item)} · Version {version.number} · {authorLabel(version, currentUserId)} · {dateLabel(version.date)}</p>
        {actions(item)}
      </li>; })}</ul>
        : <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-[#eff4ff] text-[11px] uppercase tracking-wide text-slate-600"><tr>{["Rubric name & description", "Criteria", "Used by", "Version", "Created by", "Updated", "Actions"].map(label => <th className="px-5 py-4 font-semibold" key={label}>{label}</th>)}</tr></thead><tbody>{visible.map(item => { const version = item.versions[0]; return <tr key={item.id} className="border-t border-slate-100 hover:bg-blue-50/40">
          <td className="max-w-80 px-5 py-5">{titleBlock(item)}</td>
          <td className="px-5 py-5"><span className="whitespace-nowrap rounded-lg bg-blue-50 px-2 py-1 text-xs font-medium">{criteriaLabel(version.criteria.length)}</span></td>
          <td className={`whitespace-nowrap px-5 py-5 text-xs ${usageCountOf(item) ? "font-medium text-slate-800" : "text-slate-500"}`}>{usedBy(item)}</td>
          <td className="px-5 py-5"><span className="whitespace-nowrap rounded bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-800">Version {version.number}</span></td>
          <td className="px-5 py-5 text-xs">{authorLabel(version, currentUserId)}{item.owner === "me" && !live && <span className="mt-1 block text-slate-400">You · Sample account</span>}</td>
          <td className="whitespace-nowrap px-5 py-5 text-xs text-slate-500">{dateLabel(version.date)}</td>
          <td className="px-5 py-5">{actions(item)}</td>
        </tr>; })}</tbody></table></div>}
      {!filtered.length && <div className="space-y-3 p-12 text-center"><Search className="mx-auto size-9 text-slate-300" /><h2 className="font-semibold">No rubrics found</h2><p className="text-sm text-slate-500">Try another search or create a new rubric.</p>{kind !== "INTERVIEW" && <Button variant="outline" disabled={!canCreate} onClick={onCreate}><Plus />Create rubric</Button>}</div>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-[#f8f9ff] px-5 py-4 text-xs text-slate-500"><span>Page {currentPage + 1} of {pages} · {filtered.length} items</span><div className="flex items-center gap-3"><span>5 rows per page</span><Button size="icon-sm" variant="outline" aria-label="Previous page" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}><ChevronLeft /></Button><Button size="icon-sm" variant="outline" aria-label="Next page" disabled={currentPage >= pages - 1} onClick={() => setPage(currentPage + 1)}><ChevronRight /></Button></div></div>
    </div>
  </>;
}

function RubricEditor({ original, kind: originalKind, editing, saving = false, live = false, onGenerate, onCancel, onSave }: { original?: RubricVersion; kind?: RubricKind; editing: boolean; saving?: boolean; live?: boolean; onGenerate?: (input: RubricGenerationInput) => Promise<Criterion[]>; onCancel: () => void; onSave: (value: Omit<RubricVersion, "number" | "date" | "author">) => void | Promise<void> }) {
  const [title, setTitle] = useState(original ? `${original.title}${editing ? "" : " (Copy)"}` : "");
  const [description, setDescription] = useState(original?.description ?? "");
  const [kind, setKind] = useState<RubricKind>(originalKind ?? "ASSESSMENT");
  const [criteria, setCriteria] = useState<Criterion[]>(() => original ? original.criteria.map(item => ({ ...item, id: crypto.randomUUID() })) : [{ id: crypto.randomUUID(), name: "", description: "", points: "" }]);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [bulkTarget, setBulkTarget] = useState<InterviewTargetLevel | null>(null);
  const firstTarget = criteria[0]?.targetLevel ?? null;
  const uniform = criteria.every(item => (item.targetLevel ?? null) === firstTarget);
  const defaultTarget = criteria.length && uniform ? firstTarget : bulkTarget;
  const applyTarget = (targetLevel: InterviewTargetLevel | null) => {
    setBulkTarget(targetLevel);
    setCriteria(criteria.map(item => ({ ...item, targetLevel })));
    setDirty(true);
  };
  function applyJavaStandard(target: InterviewTargetLevel) {
    if ((dirty || original) && !window.confirm("Replace this draft with the Java Backend criteria? Saved versions will stay unchanged.")) return;
    const preset = javaInterviewStandard(target);
    setTitle(preset.title);
    setDescription(preset.description);
    setCriteria(preset.criteria);
    setBulkTarget(target);
    setDirty(true);
    setErrors([]);
  }
  const [criterionNotice, setCriterionNotice] = useState("");
  const [aiOpen, setAiOpen] = useState(false);
  const [preview, setPreview] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [attempted, setAttempted] = useState(false);
  useEffect(() => { if (!dirty) return; const handle = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; }; window.addEventListener("beforeunload", handle); return () => window.removeEventListener("beforeunload", handle); }, [dirty]);
  function submit() { const validation = [...(!title.trim() ? ["Enter a rubric name."] : []), ...criterionErrors(criteria)]; setErrors(validation); setAttempted(true); if (!validation.length) { setDirty(false); Promise.resolve(onSave({ kind, title: title.trim(), description: description.trim(), criteria: criteria.map(item => ({ ...item, name: item.name.trim(), description: item.description.trim() })) })).catch(() => setDirty(true)); } }
  return <>
    <Button variant="ghost" className="-ml-3 text-blue-900" onClick={() => dirty ? setDiscard(true) : onCancel()}><ArrowLeft />Back to rubrics</Button>
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="mb-2 text-xs font-semibold uppercase tracking-wider text-blue-800">{kind === "INTERVIEW" ? "Interview Management" : "Question management"} / Rubrics / {editing ? "New version" : "Create"}</p><h1 className="text-3xl font-bold">{editing ? "Edit rubric" : "Create rubric"}</h1><p className="mt-2 text-sm text-slate-600">Define grading criteria and maximum points totaling exactly 10.</p></div></div>
    {editing && <p className="rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900">Saving creates Version {(original?.number ?? 0) + 1}. Existing questions and reviews keep their assigned version.</p>}
    {errors.length > 0 && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"><p className="font-semibold">Check your rubric before saving</p><ul className="mt-2 list-inside list-disc space-y-1">{errors.map(error => <li key={error}>{error}</li>)}</ul></div>}
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]"><div className="min-w-0 space-y-5"><section className={`${surface} space-y-5`}><h2 className="flex items-center gap-2 text-lg font-semibold"><FileText className="size-5 text-blue-800" />General information</h2><div className="space-y-2"><div className="flex justify-between text-xs"><Label htmlFor="rubric-name">Rubric name *</Label><span className="text-slate-400">{title.length} / 255</span></div><Input id="rubric-name" maxLength={255} required value={title} placeholder="e.g. Java OOP Essay Rubric" onChange={event => { setTitle(event.target.value); setDirty(true); }} /></div><div className="space-y-2"><div className="flex justify-between text-xs"><Label htmlFor="rubric-description">Description (optional)</Label><span className="text-slate-400">{description.length} / 2,000</span></div><Textarea id="rubric-description" maxLength={2000} rows={3} value={description} placeholder="Describe when this rubric should be used…" onChange={event => { setDescription(event.target.value); setDirty(true); }} /></div>
      {editing ? <p className="text-sm text-slate-600">Rubric type: {kindLabel(kind)}</p>
        : <div role="radiogroup" aria-labelledby="rubric-type-label" className="space-y-2"><p id="rubric-type-label" className="text-xs font-medium">Rubric type</p><div className="grid gap-2 sm:grid-cols-2">{([["ASSESSMENT", "Grading", "For essay and coding questions in assessments."], ["INTERVIEW", "Interview", "For AI grading of recorded interviews."]] as const).map(([value, label, hint]) =>
          <label key={value} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${kind === value ? "border-blue-700 bg-blue-50" : "border-slate-200 bg-white"}`}><input type="radio" name="rubric-type" className="mt-1" value={value} checked={kind === value} onChange={() => { setKind(value); if (value !== "INTERVIEW") applyTarget(null); setDirty(true); }} /><span><span className="block font-semibold">{label}</span><span className="block text-xs text-slate-500">{hint}</span></span></label>)}</div><p className="text-xs text-slate-500">The type cannot be changed after the rubric is created.</p></div>}</section>
    {kind === "INTERVIEW" && <section className={surface}>
      {!editing && <div className="mb-4 space-y-2 border-b pb-4">
        <label htmlFor="java-standard" className="text-sm font-medium">Java Backend starter rubric</label>
        <select id="java-standard" value="" className="w-full rounded-md border bg-background p-2 text-sm"
          onChange={event => { if (event.target.value) applyJavaStandard(event.target.value as InterviewTargetLevel); }}>
          <option value="">Choose a level to fill in five criteria</option>
          {INTERVIEW_TARGET_LEVELS.map(level => <option key={level.value} value={level.value}>{level.label}</option>)}
        </select>
        <p className="text-xs text-muted-foreground">Review each example and score band before saving a reusable version.</p>
      </div>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor="rubric-target">Set target for all criteria</Label>
        <span className="text-xs text-muted-foreground">{criteria.filter(item => item.targetLevel).length} of {criteria.length} criteria with a target</span>
      </div>
      <select id="rubric-target" aria-describedby="rubric-target-help" className="my-2 w-full rounded-md border border-input bg-background p-2 text-sm focus-visible:ring-2 focus-visible:ring-ring"
        value={uniform ? defaultTarget ?? "" : "MIXED"}
        onChange={event => applyTarget((event.target.value || null) as InterviewTargetLevel | null)}>
        {!uniform && <option disabled value="MIXED">Mixed targets</option>}
        <option value="">Not specified</option>
        {INTERVIEW_TARGET_LEVELS.map(level => <option key={level.value} value={level.value}>{level.label}</option>)}
      </select>
      <p id="rubric-target-help" className="text-xs text-muted-foreground">
        {uniform ? "Choose one target for the whole interview. Review the scoring guidance if you change the target." : "These criteria use different levels. Choose one target before scheduling an assessment."}
      </p>
    </section>}
    {criterionNotice && <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"><span className="flex items-center gap-2"><CheckCircle2 className="size-4 shrink-0 text-emerald-700" />{criterionNotice}</span><Button size="sm" variant="ghost" onClick={() => setCriterionNotice("")}>Dismiss</Button></div>}
    <CriterionListEditor criteria={criteria} defaultTarget={defaultTarget} showTargetLevel={kind === "INTERVIEW"} showIncomplete={attempted} emptyHint="No criteria yet. Add a criterion or generate a proposal with AI."
      onChange={next => { setCriteria(next); setDirty(true); }}
      onAdded={number => { setCriterionNotice(`Criterion ${number} added.`); toast.success(`Criterion ${number} added.`); }}
      actions={<Button type="button" variant="outline" className="border-purple-200 bg-white text-purple-700" onClick={() => setAiOpen(true)}><Sparkles />Generate criteria with AI</Button>} /></div><div className="xl:sticky xl:top-4"><ScoringSummary criteria={criteria} /></div></div>
    <footer className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-8px_18px_-16px_rgba(0,0,0,0.8)] backdrop-blur"><div className="flex items-center gap-3"><Button variant="ghost" onClick={() => dirty ? setDiscard(true) : onCancel()}>Cancel</Button><span className="text-xs text-slate-500">{dirty ? "Unsaved changes" : "No unsaved changes"}</span></div><div className="flex gap-2"><Button variant="outline" onClick={() => setPreview(true)}><Eye />Preview rubric</Button><Button className={primary} disabled={saving} onClick={submit}><Check />{saving ? "Saving…" : editing ? "Save new version" : "Create rubric"}</Button></div></footer>
    <RubricAiPreviewDialog live={live} onGenerate={onGenerate ? (criterionCount, additionalInstructions, objective) => onGenerate({ questionTitle: title.trim() || "Rubric", questionContent: objective, questionType: "ESSAY", criterionCount, additionalInstructions }) : undefined} open={aiOpen} onOpenChange={setAiOpen} hasCriteria={criteria.some(item => item.name.trim() || item.points || item.description.trim())} onApply={value => { setCriteria(kind === "INTERVIEW" ? value.map(item => ({ ...item, targetLevel: defaultTarget })) : value); setDirty(true); setErrors([]); setCriterionNotice(`Applied ${criteriaLabel(value.length)} from the proposal.`); toast.success(`Applied ${criteriaLabel(value.length)}.`); }} />
    <Dialog open={preview} onOpenChange={setPreview}><DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-3xl"><DialogHeader><DialogTitle>{title || "Rubric preview"}</DialogTitle><DialogDescription>{description || "Read-only preview of the current draft."}</DialogDescription></DialogHeader><p className="text-sm font-semibold text-blue-900">Total: {points(criteria)} / 10 points</p><CriteriaPreview criteria={criteria} /></DialogContent></Dialog>
    <Dialog open={discard} onOpenChange={setDiscard}><DialogContent><DialogHeader><DialogTitle>Discard changes?</DialogTitle><DialogDescription>Your unsaved rubric changes will be lost.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => setDiscard(false)}>Keep editing</Button><Button variant="destructive" onClick={onCancel}>Discard changes</Button></DialogFooter></DialogContent></Dialog>
  </>;
}

function RubricDetails({ rubric, editable, archivable = true, live = false, canCreate = true, currentUserId, loadUsage, onBack, onEdit, onDuplicate, onArchive }: { rubric: PreviewRubric; editable: boolean; archivable?: boolean; live?: boolean; canCreate?: boolean; currentUserId?: number; loadUsage?: (rubricId: string) => Promise<PreviewRubric["usage"]>; onBack: () => void; onEdit: () => void; onDuplicate: () => void; onArchive: () => void }) {
  const [tab, setTab] = useState("Overview");
  const [selectedVersion, setSelectedVersion] = useState(rubric.versions[0].number);
  const version = rubric.versions.find(item => item.number === selectedVersion) ?? rubric.versions[0];
  const latest = version.number === rubric.versions[0].number;
  const [usage, setUsage] = useState<PreviewRubric["usage"]>();
  const [usageError, setUsageError] = useState("");
  useEffect(() => {
    if (tab !== "Usage" || !loadUsage) return;
    let active = true;
    loadUsage(rubric.id).then(rows => { if (active) { setUsageError(""); setUsage(rows); } }).catch(error => { if (active) setUsageError(extractQuestionRubricError(error)); });
    return () => { active = false; };
  }, [tab, loadUsage, rubric.id]);
  const usageRows = loadUsage ? usage ?? [] : rubric.usage;
  const usageHeaders = loadUsage ? ["Question", "Question bank", "Revision"] : ["Question", "Assessment", "Assigned version"];
  return <>
    <Button className="-ml-3 text-blue-900" variant="ghost" onClick={onBack}><ArrowLeft />Back to rubrics</Button>
    <div className="flex flex-wrap items-start justify-between gap-5"><div className="max-w-3xl space-y-3"><div className="flex flex-wrap items-center gap-3"><h1 className="text-3xl font-bold">{version.title}</h1><Status archived={rubric.archived} /><KindBadge kind={rubric.kind} /></div><p className="text-xs text-slate-500"><span className="mr-2 inline-block rounded bg-blue-100 px-2 py-1 font-semibold text-blue-900">Version {version.number}{latest ? " · Latest" : " · Historical"}</span>Created by {authorLabel(version, currentUserId)} · {dateLabel(version.date)} · {criteriaLabel(version.criteria.length)} · <strong className="text-blue-900">{points(version.criteria)} points</strong></p><p className="text-sm leading-6 text-slate-600">{version.description}</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={!editable || !archivable} onClick={onArchive}><Archive />{rubric.archived ? "Restore" : "Archive"}</Button><Button variant="outline" disabled={live && !canCreate} onClick={onDuplicate}><Copy />Duplicate</Button><Button className={primary} disabled={!editable || rubric.archived} onClick={onEdit}><Pencil />Edit rubric</Button></div></div>
    {!latest && <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><span>You are viewing Version {version.number}. Historical versions are read-only.</span><Button variant="outline" size="sm" onClick={() => { setSelectedVersion(rubric.versions[0].number); setTab("Overview"); }}>View latest version</Button></div>}
    <nav aria-label="Rubric detail tabs" className="flex flex-wrap gap-2 rounded-xl bg-[#eff4ff] p-2">{[{ name: "Overview", icon: Eye }, { name: "Version history", icon: History }, { name: "Usage", icon: Share2 }].map(({ name, icon: Icon }) => <Button key={name} variant="ghost" aria-pressed={tab === name} className={tab === name ? "bg-white text-blue-900 shadow-sm" : "text-slate-600"} onClick={() => setTab(name)}><Icon />{name === "Usage" && rubric.usageCount !== undefined ? `Usage (${rubric.usageCount})` : name}{name === "Version history" && <span className="rounded-full bg-blue-50 px-2 text-xs">{rubric.versions.length}</span>}</Button>)}</nav>
    {tab === "Overview" && <><div role="img" aria-label="Point distribution" className="flex h-2 overflow-hidden rounded-full bg-slate-100">{version.criteria.map((item, index) => <span key={item.id} data-colour={criterionColour(index)} style={{ backgroundColor: criterionColour(index), width: `${Number(item.points) * 10}%` }} />)}</div><CriteriaPreview criteria={version.criteria} /></>}
    {tab === "Version history" && <section className={surface}><h2 className="mb-5 text-lg font-semibold">Version history</h2><div className="divide-y divide-slate-100">{rubric.versions.map(item => <div key={item.number} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="font-semibold">Version {item.number}{item.number === rubric.versions[0].number && <span className="ml-2 rounded bg-emerald-50 px-2 py-1 text-xs text-emerald-800">Latest</span>}</p><p className="mt-2 text-xs text-slate-500">{authorLabel(item, currentUserId)} · {dateLabel(item.date)} · {criteriaLabel(item.criteria.length)}</p></div><Button variant="outline" onClick={() => { setSelectedVersion(item.number); setTab("Overview"); }}>View version {item.number}</Button></div>)}</div></section>}
    {tab === "Usage" && <section className={surface}><h2 className="text-lg font-semibold">Usage in questions and assessments</h2><p className="my-3 text-xs text-slate-500">{loadUsage ? "Current question revisions that use this rubric." : live ? "Usage tracking for questions and assessments is not available yet." : "Sample references for layout preview. No live questions or assessments are linked."}</p>{usageError ? <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-800">{usageError}</p> : loadUsage && !usage ? <p role="status" className="text-sm text-slate-500">Loading usage…</p> : usageRows.length ? <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{usageHeaders.map(item => <th key={item} className="border-b py-3 pr-5">{item}</th>)}</tr></thead><tbody>{usageRows.map((item, index) => <tr key={`${item.question}-${index}`}><td className="border-b py-4 pr-5">{item.questionId ? <Link className="font-medium text-blue-900 hover:underline" to={`/question-rubrics/${item.questionId}/edit`}>{item.question}</Link> : item.question}</td><td className="border-b py-4 pr-5 text-slate-600">{item.assessment}</td><td className="border-b py-4">{loadUsage ? "Revision" : "Version"} {item.version}</td></tr>)}</tbody></table></div> : <p className="rounded-lg bg-slate-50 p-8 text-center text-sm text-slate-500">{loadUsage ? "No questions use this rubric yet." : "This rubric has no usage in the preview data."}</p>}</section>}
  </>;
}

const liveGateway = createRubricHttpGateway();

const roleName = (role?: string | null) => role ? role.charAt(0).toUpperCase() + role.slice(1).toLowerCase().replace(/_/g, " ") : undefined;

export default function RubricManagementPreviewPage() {
  const { activeRole } = useRoleSwitch();
  const { user } = useAuth();
  const location = useLocation();
  if (location.pathname.startsWith("/preview/"))
    return <ReviewStitchLayout><RubricManagementPreviewContent isAdmin={activeRole === "ADMIN"} /></ReviewStitchLayout>;
  const claims = tokenClaims(user?.token);
  return <MainLayout pathName={{ rubrics: "Rubrics", create: "Create rubric", edit: "Edit rubric" }}>
    <RubricManagementPreviewContent isAdmin={activeRole === "ADMIN"} roleLabel={roleName(activeRole)} currentUserId={claims.userId} gateway={liveGateway} root={LIVE_ROOT} />
  </MainLayout>;
}
