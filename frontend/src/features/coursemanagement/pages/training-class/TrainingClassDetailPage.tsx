import { classActivityQueryKeys } from "../../api/class-activity.api";
import { useCallback, useState } from "react";
import { Link, useBeforeUnload, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { Calendar as CalendarIcon, ClipboardCheck, Coins, Info, Loader2, MessageSquare, Users, GraduationCap } from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import type { ValidationErrorResponse } from "@/shared/types/common/error";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { trainingClassApi, trainingClassQueryKeys } from "../../api/training-class.api";
import { useClassPermission } from "../../hooks/useClassPermission";
import { ClassTraineeRosterTab } from "../../components/ClassTraineeRosterTab";
import { ClassAttendanceTab } from "../../components/ClassAttendanceTab";
import { ClassTopicMarksTab } from "../../components/ClassTopicMarksTab";
import { TrainingClassGeneralInfoSection } from "../../components/TrainingClassGeneralInfoSection";
import { TrainingClassStaffSection } from "../../components/TrainingClassStaffSection";
import { TrainingClassActivitiesSection } from "../../components/TrainingClassActivitiesSection";
import { TrainingClassBudgetOperationTab } from "../../components/TrainingClassBudgetOperationTab";
import { TrainingClassForm } from "../../components/TrainingClassForm";
import { TrainingClassStatusBadge } from "../../components/TrainingClassStatusBadge";
import { TrainingClassCalendarTab } from "../calendar/TrainingClassCalendarTab";
import { TRAINING_CLASS_STATUS } from "../../utils/training-class.utils";
import type { ClassStatus, TrainingClassDetailDTO, TrainingClassUpdateDTO } from "../../types/training-class.types";

const sectionClassName = "flex min-h-[32rem] w-full min-w-0 grow shrink-0 flex-col rounded-xl border bg-card shadow-xs";
const footerClassName = "z-10 flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t bg-card p-4 sm:px-6 shrink-0";
const transitions: Record<ClassStatus, ClassStatus[]> = {
  DRAFT: ["ONGOING", "CANCELLED"], ONGOING: ["COMPLETED", "CANCELLED"], COMPLETED: [], CANCELLED: [],
};

export function TrainingClassDetailPage() {
  const { id } = useParams<{ id: string }>();
  const classId = Number(id);
  const validId = /^\d+$/.test(id ?? "") && Number.isSafeInteger(classId) && classId > 0;
  const query = useQuery({
    queryKey: trainingClassQueryKeys.detail(validId ? classId : -1),
    queryFn: () => trainingClassApi.getById(classId),
    enabled: validId,
    retry: false,
  });
  const item = validId && !query.isError ? query.data : undefined;
  const errorStatus = isAxiosError(query.error) ? query.error.response?.status : undefined;
  const errorMessage = errorStatus === 404
    ? "Class not found."
    : errorStatus === 403
      ? "You do not have permission to view this class."
      : "Failed to load class details. Please try again.";

  return (
    <MainLayout pathName={{ classes: "Class List", detail: "Class Details" }}>
      {item ? <ClassDetails key={item.id} item={item} /> : <section aria-label="Class details" className={sectionClassName}>
        <header className="flex flex-wrap items-center gap-3 border-b px-4 py-4 sm:px-6">
          <h1 className="min-w-0 text-lg font-bold [overflow-wrap:anywhere]">
            Class Details
          </h1>
        </header>

        <div className="min-w-0 flex-1 p-4 sm:p-6" aria-busy={validId && query.isFetching}>
          {!validId ? (
            <p role="alert" className="p-6 text-center text-destructive">Invalid Class ID.</p>
          ) : query.isPending ? (
            <p role="status" className="flex items-center justify-center gap-2 p-6 text-muted-foreground">
              <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" /> Loading class details...
            </p>
          ) : (
            <div className="space-y-3 p-6 text-center">
              <p role="alert" className="text-destructive">{errorMessage}</p>
              <Button type="button" variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>
                Retry class details
              </Button>
            </div>
          )}
        </div>

        <footer className={footerClassName}>
          <Button type="button" variant="outline" asChild><Link to="/classes">Back</Link></Button>
          <Button type="button" disabled>Save changes</Button>
        </footer>
      </section>}
    </MainLayout>
  );
}

function ClassDetails({ item }: { item: TrainingClassDetailDTO }) {
  const perm = useClassPermission(item);
  const client = useQueryClient();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab") || "general";
  const currentTab = rawTab === "trainee-list" ? "trainees" : rawTab;
  const [editing, setEditing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [feedback, setFeedback] = useState<{ message: string; error: boolean } | null>(null);
  const [target, setTarget] = useState<ClassStatus | "">("");
  const [confirmation, setConfirmation] = useState<"status" | "cancel" | "back" | null>(null);
  const editable = item.status === "DRAFT" || item.status === "ONGOING";
  const allowed = transitions[item.status];

  async function synchronize(data: TrainingClassDetailDTO) {
    client.setQueryData(trainingClassQueryKeys.detail(item.id), data);
    await Promise.all([
      client.invalidateQueries({ queryKey: trainingClassQueryKeys.lists }),
      client.invalidateQueries({ queryKey: classActivityQueryKeys.all }),
    ]);
  }
  function mutationError(error: unknown, fallback: string) {
    const body = isAxiosError<ValidationErrorResponse>(error) ? error.response?.data : undefined;
    setFieldErrors(body?.errors ?? body?.data ?? {});
    setFeedback({ message: extractApiErrorMessage(error, fallback), error: true });
  }
  const save = useMutation({
    mutationFn: (payload: TrainingClassUpdateDTO) => trainingClassApi.updateClass(item.id, payload),
    onMutate: () => client.cancelQueries({ queryKey: trainingClassQueryKeys.detail(item.id) }),
    onSuccess: async (data) => {
      await synchronize(data);
      setEditing(false);
      setDirty(false);
      setFeedback({ message: "Class details saved successfully.", error: false });
    },
    onError: (error: unknown) => mutationError(error, "Failed to save class details."),
  });
  const status = useMutation({
    mutationFn: (next: ClassStatus) => trainingClassApi.changeStatus(item.id, next),
    onMutate: () => client.cancelQueries({ queryKey: trainingClassQueryKeys.detail(item.id) }),
    onSuccess: async (data) => {
      await synchronize(data);
      setTarget("");
      setConfirmation(null);
      setFeedback({ message: "Class status updated successfully.", error: false });
    },
    onError: (error: unknown) => {
      setConfirmation(null);
      mutationError(error, "Failed to update class status.");
    },
  });
  const pending = save.isPending || status.isPending;
  useBeforeUnload(useCallback((event: BeforeUnloadEvent) => {
    if (dirty || pending) event.preventDefault();
  }, [dirty, pending]));

  function leaveEditing(action: "cancel" | "back") {
    if (pending) return;
    if (dirty) { setConfirmation(action); return; }
    discard(action);
  }
  function discard(action: "cancel" | "back") {
    setEditing(false);
    setDirty(false);
    setFieldErrors({});
    setFeedback(null);
    setConfirmation(null);
    if (action === "back") navigate("/classes");
  }

  return (
    <section aria-label="Class details" className={sectionClassName}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-4 sm:px-6">
        <div className="flex min-w-0 flex-wrap items-center gap-3"><h1 className="min-w-0 text-lg font-bold [overflow-wrap:anywhere]">Class Details: {item.code}</h1><TrainingClassStatusBadge status={item.status} /></div>
        <div className="flex flex-wrap items-center gap-2">
          {perm.canEditGeneral && !editing && <Button type="button" variant="outline" disabled={pending} onClick={() => { setEditing(true); setFieldErrors({}); setFeedback(null); }}>Edit details</Button>}
          {perm.canChangeStatus && allowed.length > 0 && <>
            <Select value={allowed.includes(target as ClassStatus) ? target : ""} disabled={editing || pending} onValueChange={(value) => setTarget(value as ClassStatus)}>
              <SelectTrigger aria-label="New class status" className="w-44"><SelectValue placeholder="Select status" /></SelectTrigger>
              <SelectContent>{allowed.map((next) => <SelectItem key={next} value={next}>{TRAINING_CLASS_STATUS[next].label}</SelectItem>)}</SelectContent>
            </Select>
            <Button type="button" disabled={editing || pending || !allowed.includes(target as ClassStatus)} onClick={() => { setFeedback(null); setConfirmation("status"); }}>Change status</Button>
          </>}
        </div>
      </header>
      {feedback && <p role={feedback.error ? "alert" : "status"} className={`mx-4 mt-4 rounded border p-3 text-sm ${feedback.error ? "text-destructive" : "text-emerald-700 dark:text-emerald-300"}`}>{feedback.message}</p>}
      {editing && editable ? <>
        <p className="px-4 pt-4 text-sm text-muted-foreground">Save or cancel editing before changing class status.</p>
        <TrainingClassForm mode="edit" item={item} pending={pending} fieldErrors={fieldErrors} onDirtyChange={setDirty}
          onSubmit={(payload) => { setFieldErrors({}); setFeedback(null); save.mutate(payload); }} onCancel={() => leaveEditing("cancel")} onBack={() => leaveEditing("back")} />
      </> : <>
        <div className="min-w-0 flex-1 p-4 sm:p-6">
          {!editable && currentTab !== "activities" && <p className="mb-4 text-sm text-muted-foreground">Completed and cancelled classes are read-only.</p>}
          <Tabs
            value={currentTab}
            onValueChange={(val) =>
              setSearchParams((prev) => {
                const n = new URLSearchParams(prev);
                n.set("tab", val);
                return n;
              })
            }
            className="w-full gap-3"
          >
            <div className="w-full overflow-x-auto">
              <TabsList className={`grid ${perm.canViewActivities ? "grid-cols-8 min-w-[780px]" : "grid-cols-7 min-w-[700px]"} w-full h-auto p-1 bg-muted/80 rounded-xl gap-1`}>
                <TabsTrigger value="general" className="gap-1.5 py-2 px-2 text-xs xl:text-sm font-medium whitespace-nowrap">
                  <Info className="h-4 w-4 shrink-0" />
                  <span>Class Info</span>
                </TabsTrigger>
                <TabsTrigger value="trainees" className="gap-1.5 py-2 px-2 text-xs xl:text-sm font-medium whitespace-nowrap">
                  <GraduationCap className="h-4 w-4 shrink-0" />
                  <span>Trainee List</span>
                </TabsTrigger>
                <TabsTrigger value="staffs" className="gap-1.5 py-2 px-2 text-xs xl:text-sm font-medium whitespace-nowrap">
                  <Users className="h-4 w-4 shrink-0" />
                  <span>Staffs</span>
                </TabsTrigger>
                <TabsTrigger value="calendar" className="gap-1.5 py-2 px-2 text-xs xl:text-sm font-medium whitespace-nowrap">
                  <CalendarIcon className="h-4 w-4 shrink-0" />
                  <span>Calendar</span>
                </TabsTrigger>
                <TabsTrigger value="attendance" className="gap-1.5 py-2 px-2 text-xs xl:text-sm font-medium whitespace-nowrap">
                  <ClipboardCheck className="h-4 w-4 shrink-0" />
                  <span>Attendance</span>
                </TabsTrigger>
                <TabsTrigger value="marks" className="gap-1.5 py-2 px-2 text-xs xl:text-sm font-medium whitespace-nowrap">
                  <GraduationCap className="h-4 w-4 shrink-0" />
                  <span>Marks</span>
                </TabsTrigger>
                {perm.canViewActivities && (
                  <TabsTrigger value="activities" className="gap-1.5 py-2 px-2 text-xs xl:text-sm font-medium whitespace-nowrap">
                    <MessageSquare className="h-4 w-4 shrink-0" />
                    <span>Activities</span>
                  </TabsTrigger>
                )}
                <TabsTrigger value="budget-operation" className="gap-1.5 py-2 px-2 text-xs xl:text-sm font-medium whitespace-nowrap">
                  <Coins className="h-4 w-4 shrink-0" />
                  <span>Budget & Operation</span>
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="general" className="space-y-6">
              <TrainingClassGeneralInfoSection trainingClass={item} />
            </TabsContent>

            <TabsContent value="trainees" className="space-y-6">
              <ClassTraineeRosterTab
                classId={item.id}
                classCode={item.code}
                classStatus={item.status}
                plannedCapacity={item.plannedTraineeCount}
                canManageTrainees={perm.canManageTrainees}
              />
            </TabsContent>

            <TabsContent value="staffs" className="space-y-6">
              <TrainingClassStaffSection
                trainingClassId={item.id}
                classCode={item.code}
                editable={editable && perm.canManageStaff}
                initialStaffs={item.classStaffs}
              />
            </TabsContent>

            <TabsContent value="calendar" className="space-y-6">
              <TrainingClassCalendarTab classId={item.id} classCode={item.code} canManageCalendar={perm.canManageCalendar} />
            </TabsContent>

            <TabsContent value="attendance" className="space-y-6">
              <ClassAttendanceTab
                classId={item.id}
                classCode={item.code}
                canEditAttendance={perm.canEditAttendance}
              />
            </TabsContent>

            <TabsContent value="marks" className="space-y-6">
              <ClassTopicMarksTab
                classId={item.id}
                classCode={item.code}
                canEditMarks={perm.canEditMarks}
              />
            </TabsContent>

            {perm.canViewActivities && (
              <TabsContent value="activities" forceMount className="space-y-6 data-[state=inactive]:hidden">
                <TrainingClassActivitiesSection trainingClassId={item.id} active={currentTab === "activities"} />
              </TabsContent>
            )}

            <TabsContent value="budget-operation" className="space-y-6">
              <TrainingClassBudgetOperationTab
                classId={item.id}
                classCode={item.code}
                editable={editable}
              />
            </TabsContent>
          </Tabs>
        </div>
        {currentTab !== "budget-operation" && currentTab !== "attendance" && currentTab !== "marks" && (
          <footer className={footerClassName}>
            <Button type="button" variant="outline" disabled={pending} onClick={() => leaveEditing("back")}>
              Back
            </Button>
            <Button type="button" disabled>Save changes</Button>
          </footer>
        )}
      </>}
      <Dialog open={confirmation !== null} onOpenChange={(open) => { if (!open && !pending) setConfirmation(null); }}>
        <DialogContent showCloseButton={!pending} onEscapeKeyDown={(event) => { if (pending) event.preventDefault(); }} onPointerDownOutside={(event) => { if (pending) event.preventDefault(); }}>
          <DialogHeader><DialogTitle>{confirmation === "status" ? "Change class status?" : "Discard unsaved changes?"}</DialogTitle>
            <DialogDescription>{confirmation === "status" && target ? `${TRAINING_CLASS_STATUS[item.status].label} → ${TRAINING_CLASS_STATUS[target].label}. ${target === "COMPLETED" || target === "CANCELLED" ? "The class will become read-only." : "The class will be in progress."}` : "Your changes will not be saved."}</DialogDescription>
          </DialogHeader>
          <DialogFooter><Button type="button" variant="outline" disabled={pending} onClick={() => setConfirmation(null)}>Keep {confirmation === "status" ? "current status" : "editing"}</Button>
            <Button type="button" disabled={pending} onClick={() => {
              if (confirmation === "status") { if (!editing && allowed.includes(target as ClassStatus)) status.mutate(target as ClassStatus); }
              else if (confirmation) discard(confirmation);
            }}>{pending ? "Updating..." : confirmation === "status" ? "Confirm status change" : "Discard changes"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
