import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { AlertCircle, CalendarDays, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { Switch } from "@/shared/components/ui/switch";
import {
  WEEKDAYS,
  WEEKDAY_LABELS,
  type DayOfWeek,
  type SlotPatternDetailDTO,
  type SlotPatternFormValues,
  type WeeklyScheduleState,
} from "../../../types/slot-pattern.types";
import {
  formatTimeForUi,
  slotPatternApi,
  slotPatternQueryKeys,
} from "../../../api/slot-pattern.api";
import { academyBrandApi } from "../../../api/academy-brand.api";
import { departmentApi } from "@/features/usermanagement/api/department.api";
import { WeeklyScheduleEditor } from "./WeeklyScheduleEditor";

interface SlotPatternFormModalProps {
  open: boolean;
  onClose: () => void;
  initialData?: SlotPatternDetailDTO | null;
  onSuccess: () => void;
}

const buildDefaultSchedule = (): WeeklyScheduleState => {
  const state = {} as WeeklyScheduleState;
  WEEKDAYS.forEach((day) => {
    const isStandardWeekday =
      day === "MONDAY" ||
      day === "TUESDAY" ||
      day === "WEDNESDAY" ||
      day === "THURSDAY" ||
      day === "FRIDAY";

    state[day] = {
      dayOfWeek: day,
      active: isStandardWeekday,
      sections: isStandardWeekday
        ? [
            { sectionNo: 1, startTime: "08:00", endTime: "12:00" },
            { sectionNo: 2, startTime: "13:00", endTime: "17:00" },
          ]
        : [],
    };
  });
  return state;
};

const mapDetailToSchedule = (detail: SlotPatternDetailDTO): WeeklyScheduleState => {
  const state = {} as WeeklyScheduleState;
  const sectionsByDay = new Map<DayOfWeek, SlotPatternDetailDTO["slotSections"]>();

  for (const sec of detail.slotSections || []) {
    const existing = sectionsByDay.get(sec.dayOfWeek) || [];
    existing.push(sec);
    sectionsByDay.set(sec.dayOfWeek, existing);
  }

  WEEKDAYS.forEach((day) => {
    const rawSections = sectionsByDay.get(day) || [];
    const sorted = [...rawSections].sort((a, b) => {
      if (a.sectionNo !== b.sectionNo) return a.sectionNo - b.sectionNo;
      return a.startTime.localeCompare(b.startTime);
    });

    state[day] = {
      dayOfWeek: day,
      active: sorted.length > 0,
      sections: sorted.map((s, idx) => ({
        id: s.id,
        sectionNo: idx + 1,
        startTime: formatTimeForUi(s.startTime),
        endTime: formatTimeForUi(s.endTime),
      })),
    };
  });

  return state;
};

export const SlotPatternFormModal: React.FC<SlotPatternFormModalProps> = ({
  open,
  onClose,
  initialData,
  onSuccess,
}) => {
  const queryClient = useQueryClient();
  const isEdit = !!initialData;

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [isCodeManuallyChanged, setIsCodeManuallyChanged] = useState(false);
  const [academyBrandId, setAcademyBrandId] = useState<number | null>(null);
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const [isActive, setIsActive] = useState(true);
  const [schedule, setSchedule] = useState<WeeklyScheduleState>(buildDefaultSchedule);

  const [formErrors, setFormErrors] = useState<{
    name?: string;
    code?: string;
    general?: string;
    byDay?: Record<DayOfWeek, string[]>;
  }>({});

  // Lookups: Academy Brands
  const { data: brandPage } = useQuery({
    queryKey: ["academy-brands-lookup"],
    queryFn: () => academyBrandApi.getPage({ page: 0, size: 100 }),
    enabled: open,
  });

  // Lookups: Departments / Sites
  const { data: deptPage } = useQuery({
    queryKey: ["departments-lookup"],
    queryFn: () => departmentApi.getPage({ page: 0, size: 100 }),
    enabled: open,
  });

  const brands = brandPage?.content || [];
  const departments = deptPage?.content || [];

  // Reset or Populate form when modal opens
  useEffect(() => {
    if (!open) {
      setFormErrors({});
      return;
    }

    if (initialData) {
      setName(initialData.name || "");
      setCode(initialData.code || "");
      setIsCodeManuallyChanged(true);
      setAcademyBrandId(initialData.academyBrandId ?? null);
      setDepartmentId(initialData.departmentId ?? null);
      setIsActive(initialData.isActive ?? true);
      setSchedule(mapDetailToSchedule(initialData));
    } else {
      setName("");
      setCode("");
      setIsCodeManuallyChanged(false);
      setAcademyBrandId(null);
      setDepartmentId(null);
      setIsActive(true);
      setSchedule(buildDefaultSchedule());
    }
    setFormErrors({});
  }, [open, initialData]);

  // Auto-generate code from name if user hasn't explicitly edited code
  const handleNameChange = (val: string) => {
    setName(val);
    if (!isCodeManuallyChanged && !isEdit) {
      const generatedCode = val
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 100);
      setCode(generatedCode);
    }
  };

  const validateForm = (): boolean => {
    const errors: {
      name?: string;
      code?: string;
      general?: string;
      byDay: Record<DayOfWeek, string[]>;
    } = {
      byDay: {} as Record<DayOfWeek, string[]>,
    };

    if (!name.trim()) {
      errors.name = "Pattern name is required.";
    } else if (name.trim().length > 255) {
      errors.name = "Pattern name must not exceed 255 characters.";
    }

    if (!code.trim()) {
      errors.code = "Pattern code is required.";
    } else if (code.trim().length > 100) {
      errors.code = "Pattern code must not exceed 100 characters.";
    }

    let totalActiveSections = 0;

    for (const day of WEEKDAYS) {
      const dayState = schedule[day];
      if (!dayState || !dayState.active) continue;

      const dayErrors: string[] = [];
      const dayLabel = WEEKDAY_LABELS[day];

      if (dayState.sections.length === 0) {
        dayErrors.push(`${dayLabel} is marked Active but has no time sections. Add a section or deactivate this day.`);
      }

      totalActiveSections += dayState.sections.length;

      // Validate each section's start & end times
      dayState.sections.forEach((sec, idx) => {
        const secLabel = `Section ${idx + 1}`;
        if (!sec.startTime || !sec.endTime) {
          dayErrors.push(`${secLabel}: Start time and End time are required.`);
          return;
        }

        if (sec.startTime >= sec.endTime) {
          dayErrors.push(`${secLabel}: Start time (${sec.startTime}) must be earlier than End time (${sec.endTime}).`);
        }
      });

      // Validate overlapping sections on the same day
      const sections = dayState.sections;
      for (let i = 0; i < sections.length; i++) {
        for (let j = i + 1; j < sections.length; j++) {
          const s1 = sections[i];
          const s2 = sections[j];
          if (!s1.startTime || !s1.endTime || !s2.startTime || !s2.endTime) continue;

          // Two intervals [A_start, A_end) and [B_start, B_end) overlap iff:
          // A_start < B_end && B_start < A_end
          if (s1.startTime < s2.endTime && s2.startTime < s1.endTime) {
            dayErrors.push(
              `Overlap detected: Section ${i + 1} (${s1.startTime} - ${s1.endTime}) overlaps with Section ${j + 1} (${s2.startTime} - ${s2.endTime}).`
            );
          }
        }
      }

      if (dayErrors.length > 0) {
        errors.byDay[day] = dayErrors;
      }
    }

    if (totalActiveSections === 0) {
      errors.general = "Please configure at least one active day with valid time sections.";
    }

    setFormErrors(errors);

    const hasDayErrors = Object.keys(errors.byDay).length > 0;
    return !errors.name && !errors.code && !errors.general && !hasDayErrors;
  };

  const mutation = useMutation({
    mutationFn: (values: SlotPatternFormValues) => slotPatternApi.saveWithSections(values),
    onSuccess: (saved) => {
      toast.success(
        isEdit
          ? `Slot pattern "${saved.name}" updated successfully.`
          : `Slot pattern "${saved.name}" created successfully.`
      );
      void queryClient.invalidateQueries({ queryKey: slotPatternQueryKeys.all });
      onSuccess();
      onClose();
    },
    onError: (err: unknown) => {
      let message = "Failed to save slot pattern.";
      if (isAxiosError(err)) {
        const body = err.response?.data as
          | {
              message?: string;
              data?: Record<string, string | string[]>;
              errors?: Record<string, string | string[]>;
            }
          | undefined;
        if (body?.data && typeof body.data === "object") {
          const firstVal = Object.values(body.data)[0];
          if (Array.isArray(firstVal) && firstVal.length > 0) message = firstVal[0];
          else if (typeof firstVal === "string") message = firstVal;
        } else if (body?.message) {
          message = body.message;
        } else if (body?.errors && typeof body.errors === "object") {
          const firstVal = Object.values(body.errors)[0];
          if (Array.isArray(firstVal) && firstVal.length > 0) message = firstVal[0];
          else if (typeof firstVal === "string") message = firstVal;
        }
      }
      toast.error(message);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mutation.isPending) return;

    if (!validateForm()) {
      toast.error("Please review the highlighted validation errors before saving.");
      return;
    }

    mutation.mutate({
      id: initialData?.id,
      code: code.trim(),
      name: name.trim(),
      academyBrandId,
      departmentId,
      isActive,
      schedule,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="p-6 border-b bg-muted/20">
          <div className="flex items-center gap-2 text-primary">
            <CalendarDays className="h-5 w-5" />
            <DialogTitle className="text-lg font-bold text-foreground">
              {isEdit ? "Edit Slot Pattern" : "Create Slot Pattern"}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground mt-1">
            {isEdit
              ? "Modify weekly pattern schedule and time section allocations."
              : "Define a reusable weekly schedule template for classes and courses."}
          </DialogDescription>
        </DialogHeader>

        {/* Scrollable Form Body */}
        <form
          id="slot-pattern-form"
          onSubmit={handleSubmit}
          noValidate
          className="flex-1 overflow-y-auto p-6 space-y-6"
        >
          {/* General alert banner if any */}
          {formErrors.general && (
            <div className="rounded-lg bg-destructive/10 p-3 text-xs text-destructive flex items-center gap-2 border border-destructive/20">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{formErrors.general}</span>
            </div>
          )}

          {/* Basic Info Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Pattern Name */}
            <div className="space-y-1.5">
              <Label htmlFor="sp-name" className="text-xs font-semibold">
                Pattern Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="sp-name"
                value={name}
                placeholder="e.g. Full Time 2,3,4,5,6"
                disabled={mutation.isPending}
                maxLength={255}
                onChange={(e) => {
                  handleNameChange(e.target.value);
                  if (formErrors.name) setFormErrors((prev) => ({ ...prev, name: undefined }));
                }}
                className={`text-xs h-9 ${formErrors.name ? "border-destructive focus-visible:ring-destructive" : ""}`}
                required
              />
              {formErrors.name && (
                <p className="text-[11px] text-destructive">{formErrors.name}</p>
              )}
            </div>

            {/* Pattern Code */}
            <div className="space-y-1.5">
              <Label htmlFor="sp-code" className="text-xs font-semibold">
                Pattern Code <span className="text-destructive">*</span>
              </Label>
              <Input
                id="sp-code"
                value={code}
                placeholder="e.g. FULL_TIME_MON_FRI"
                disabled={mutation.isPending}
                maxLength={100}
                onChange={(e) => {
                  setCode(e.target.value);
                  setIsCodeManuallyChanged(true);
                  if (formErrors.code) setFormErrors((prev) => ({ ...prev, code: undefined }));
                }}
                className={`text-xs h-9 font-mono ${formErrors.code ? "border-destructive focus-visible:ring-destructive" : ""}`}
                required
              />
              {formErrors.code && (
                <p className="text-[11px] text-destructive">{formErrors.code}</p>
              )}
            </div>

            {/* Academy Brand */}
            <div className="space-y-1.5">
              <Label htmlFor="sp-brand" className="text-xs font-semibold">
                Academy Brand
              </Label>
              <Select
                value={academyBrandId ? String(academyBrandId) : "ALL"}
                onValueChange={(val) => setAcademyBrandId(val === "ALL" ? null : Number(val))}
                disabled={mutation.isPending}
              >
                <SelectTrigger id="sp-brand" className="text-xs h-9">
                  <SelectValue placeholder="System-wide (All brands)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">System-wide (All brands)</SelectItem>
                  {brands.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      [{b.code}] {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                Leave unselected to apply across the entire academy.
              </p>
            </div>

            {/* Department / Site */}
            <div className="space-y-1.5">
              <Label htmlFor="sp-dept" className="text-xs font-semibold">
                Department / Site
              </Label>
              <Select
                value={departmentId ? String(departmentId) : "ALL"}
                onValueChange={(val) => setDepartmentId(val === "ALL" ? null : Number(val))}
                disabled={mutation.isPending}
              >
                <SelectTrigger id="sp-dept" className="text-xs h-9">
                  <SelectValue placeholder="All departments" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All departments</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={String(d.id)}>
                      {d.code ? `[${d.code}] ` : ""}
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                Optional department or branch restriction.
              </p>
            </div>

            {/* Pattern Active Status */}
            <div className="md:col-span-2 flex items-center justify-between rounded-lg border p-3 bg-muted/20">
              <div>
                <Label htmlFor="sp-is-active" className="text-xs font-semibold cursor-pointer">
                  Pattern Active Status
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  Enable or disable this slot pattern for course and calendar scheduling.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="sp-is-active"
                  checked={isActive}
                  disabled={mutation.isPending}
                  onCheckedChange={setIsActive}
                />
                <span className="text-xs font-medium text-foreground">
                  {isActive ? "Active" : "Inactive"}
                </span>
              </div>
            </div>
          </div>

          {/* Weekly Schedule Section */}
          <div className="pt-2">
            <WeeklyScheduleEditor
              schedule={schedule}
              onChange={setSchedule}
              disabled={mutation.isPending}
              errorsByDay={formErrors.byDay}
            />
          </div>
        </form>

        {/* Footer */}
        <DialogFooter className="p-4 border-t bg-muted/10 gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={mutation.isPending}
            onClick={onClose}
            className="text-xs h-9"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="slot-pattern-form"
            size="sm"
            disabled={mutation.isPending}
            className="text-xs h-9 gap-1.5 font-medium"
          >
            {mutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Save Slot Pattern
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
