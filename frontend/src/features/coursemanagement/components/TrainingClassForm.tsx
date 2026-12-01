import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import {
  getClassAcademyBrandOptions, getClassActiveProgramOptions, getClassDepartmentOptions, getClassDeliveryTypeOptions, getClassSkillOptions,
  getClassTraineeTypeOptions, getClassTrainingFormatOptions, trainingClassLookupQueryKeys,
} from "../api/training-class-lookups.api";
import type { TrainingClassCreateDTO, TrainingClassDetailDTO, TrainingClassUpdateDTO } from "../types/training-class.types";
import { getClassToday } from "../utils/training-class.utils";

const textFields = [
  { field: "code", label: "Class Code", max: 100 },
  { field: "name", label: "Class Name", max: 255 },
  { field: "location", label: "Location", max: 255 },
  { field: "subjectType", label: "Subject Type", max: 100 },
  { field: "scope", label: "Scope", max: 100 },
  { field: "keyProgram", label: "Key Program", max: 255 },
  { field: "note", label: "Note", max: undefined },
] as const;
const dateFields = [
  { field: "expectedStartDate", label: "Expected Start Date" },
  { field: "expectedEndDate", label: "Expected End Date" },
  { field: "actualStartDate", label: "Actual Start Date" },
  { field: "actualEndDate", label: "Actual End Date" },
  { field: "earlyGraduatedDate", label: "Early Graduated Date" },
] as const;
const booleanFields = [
  { field: "globalSe", label: "Global SE" },
  { field: "jobRecommendation", label: "Job Recommendation" },
  { field: "salaryPaid", label: "Salary Paid" },
  { field: "isActive", label: "Active" },
] as const;
const relationFields = ["academyBrandId", "traineeTypeId", "departmentId", "trainingFormatId", "deliveryTypeId", "skillId"] as const;
type Field = typeof textFields[number]["field"] | typeof dateFields[number]["field"]
  | typeof booleanFields[number]["field"] | typeof relationFields[number] | "plannedTraineeCount" | "plannedRevenue" | "programId";
type FormValues = Record<Field, string>;
type Errors = Record<string, string[]>;

type Props = {
  pending: boolean;
  fieldErrors: Errors;
  onDirtyChange?: (dirty: boolean) => void;
  onCancel: () => void;
  onBack?: () => void;
} & ({ mode: "create"; item?: never; onSubmit: (payload: TrainingClassCreateDTO) => void }
  | { mode: "edit"; item: TrainingClassDetailDTO; onSubmit: (payload: TrainingClassUpdateDTO) => void });

export function TrainingClassForm(props: Props) {
  const { item, pending, fieldErrors, onDirtyChange, onCancel, onBack } = props;
  const creating = props.mode === "create";
  const today = getClassToday();
  const visibleDateFields = dateFields.filter(({ field }) => !creating
    || field === "expectedStartDate" || field === "expectedEndDate");
  const [original] = useState(() => Object.fromEntries([
    ...textFields.map(({ field }) => field), ...dateFields.map(({ field }) => field),
    ...booleanFields.map(({ field }) => field), ...relationFields, "plannedTraineeCount", "plannedRevenue", "programId",
  ].map((field) => [field, field === "isActive" && creating ? "true" : field === "plannedRevenue"
    ? String(item?.plannedRevenue ?? "").replace(/\.0+$/, "")
    : String(item?.[field as keyof TrainingClassDetailDTO] ?? "")])) as FormValues);
  const [form, setForm] = useState(original);
  const [errors, setErrors] = useState<Errors>({});
  const [dismissed, setDismissed] = useState<Record<string, string[] | undefined>>({});
  const brands = useQuery({ queryKey: trainingClassLookupQueryKeys.academyBrands(true), queryFn: () => getClassAcademyBrandOptions(true), retry: false });
  const trainees = useQuery({ queryKey: trainingClassLookupQueryKeys.traineeTypes, queryFn: getClassTraineeTypeOptions, retry: false });
  const formats = useQuery({ queryKey: trainingClassLookupQueryKeys.trainingFormats, queryFn: getClassTrainingFormatOptions, retry: false });
  const deliveries = useQuery({ queryKey: trainingClassLookupQueryKeys.deliveryTypes, queryFn: getClassDeliveryTypeOptions, retry: false });
  const skills = useQuery({ queryKey: trainingClassLookupQueryKeys.skills, queryFn: getClassSkillOptions, retry: false });
  const programs = useQuery({ queryKey: trainingClassLookupQueryKeys.activePrograms, queryFn: getClassActiveProgramOptions, retry: false });
  const departments = useQuery({ queryKey: trainingClassLookupQueryKeys.departments, queryFn: getClassDepartmentOptions, retry: false });
  const relations = [
    { field: "programId", label: "Training Program", name: item ? `${item.programCode} (${item.programVersion}) - ${item.programName}` : undefined,
      query: { ...programs, data: programs.data?.filter((option) => option.status === "ACTIVE").map((option) => ({ ...option, name: `${option.code} (${option.version}) - ${option.name}` })) } },
    { field: "departmentId", label: "Supplier/Partner", name: item?.departmentName || item?.departmentCode, query: departments },
    { field: "academyBrandId", label: "Site", name: item?.academyBrandName || item?.academyBrandCode, query: brands },
    { field: "traineeTypeId", label: "Trainee Type", name: item?.traineeTypeName || item?.traineeTypeCode, query: trainees },
    { field: "trainingFormatId", label: "Format Type", name: item?.trainingFormatName || item?.trainingFormatCode, query: formats },
    { field: "deliveryTypeId", label: "Delivery Type", name: item?.deliveryTypeName || item?.deliveryTypeCode, query: deliveries },
    { field: "skillId", label: "Skills", name: item?.skillName || item?.skillCode, query: skills },
  ] as const;
  const dirty = JSON.stringify(form) !== JSON.stringify(original);
  const lookupsReady = relations.every(({ query }) => query.isSuccess && !query.isFetching);

  function change(field: Field, value: string) {
    const next = { ...form, [field]: value };
    setForm(next);
    setErrors((previous) => ({ ...previous, [field]: [] }));
    setDismissed((previous) => ({ ...previous, [field]: fieldErrors[field] }));
    onDirtyChange?.(JSON.stringify(next) !== JSON.stringify(original));
  }
  function messages(field: Field) {
    return errors[field]?.length ? errors[field] : dismissed[field] !== fieldErrors[field] ? fieldErrors[field] ?? [] : [];
  }
  function inputProps(field: Field) {
    return { id: `class-form-${field}`, "aria-invalid": messages(field).length > 0,
      "aria-describedby": messages(field).length ? `class-form-${field}-error` : undefined };
  }
  function errorText(field: Field) {
    return messages(field).length > 0 && <p role="alert" id={`class-form-${field}-error`} className="text-sm text-destructive">{messages(field).join(" ")}</p>;
  }
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || (!creating && !dirty) || !lookupsReady) return;
    const validation: Errors = {};
    const fail = (field: Field, message: string) => { validation[field] = [message]; };
    for (const { field, max } of textFields) {
      if (max && form[field].length > max) fail(field, `Use at most ${max} characters.`);
    }
    for (const field of ["code", "name"] as const) {
      if (!form[field].trim()) fail(field, "This field is required.");
    }
    for (const field of [...relationFields, ...booleanFields.map(({ field }) => field), ...visibleDateFields.map(({ field }) => field), "plannedRevenue", "plannedTraineeCount"] as const) {
      if (field !== "departmentId" && original[field] !== "" && form[field] === "") fail(field, "A value is required once set.");
    }
    for (const { field, query } of relations) {
      const value = form[field];
      if ((field === "programId" || field === "academyBrandId" || field === "traineeTypeId") && !value) fail(field, "Select a value.");
      if (value && value !== original[field] && !query.data?.some((option) => String(option.id) === value && option.isActive !== false)) fail(field, "Select an available option.");
    }
    const count = form.plannedTraineeCount;
    if (count && (!/^\d+$/.test(count) || Number(count) > 2147483647)) fail("plannedTraineeCount", "Enter a whole number from 0 to 2147483647.");
    if (form.plannedRevenue && !/^\d{1,17}$/.test(form.plannedRevenue)) fail("plannedRevenue", "Enter a whole VND amount with at most 17 digits.");
    for (const { field } of visibleDateFields) {
      const value = form[field];
      const date = new Date(`${value}T00:00:00Z`);
      if ((field === "expectedStartDate" || field === "expectedEndDate") && !value) fail(field, "This date is required.");
      else if (value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value)) fail(field, "Enter a valid date.");
      else if ((field === "expectedStartDate" || field === "expectedEndDate") && value
        && (creating || value !== original[field]) && value < getClassToday()) fail(field, "Date must not be in the past.");
    }
    if (form.expectedStartDate && form.expectedEndDate && form.expectedEndDate < form.expectedStartDate) fail("expectedEndDate", "End date must not be before start date.");
    if (form.actualStartDate && form.actualEndDate && form.actualEndDate < form.actualStartDate) fail("actualEndDate", "End date must not be before start date.");
    setErrors(validation);
    if (Object.keys(validation).length) return;
    const payload: TrainingClassUpdateDTO = {};
    for (const { field } of textFields) if (form[field] !== original[field]) payload[field] = form[field];
    for (const { field } of visibleDateFields) if (form[field] !== original[field] && form[field]) payload[field] = form[field];
    for (const field of relationFields) if (form[field] !== original[field] && form[field]) payload[field] = Number(form[field]);
    if (form.departmentId !== original.departmentId && !form.departmentId) payload.departmentId = null;
    if (form.programId !== original.programId && form.programId) payload.programId = Number(form.programId);
    for (const { field } of booleanFields) if (form[field] !== original[field] && form[field]) payload[field] = form[field] === "true";
    if (count !== original.plannedTraineeCount && count) payload.plannedTraineeCount = Number(count);
    if (form.plannedRevenue !== original.plannedRevenue && form.plannedRevenue) payload.plannedRevenue = form.plannedRevenue;
    if (props.mode === "create") {
      props.onSubmit({ ...payload, code: form.code.trim(), name: form.name.trim(), programId: Number(form.programId),
        academyBrandId: Number(form.academyBrandId), traineeTypeId: Number(form.traineeTypeId),
        expectedStartDate: form.expectedStartDate, expectedEndDate: form.expectedEndDate, isActive: form.isActive === "true" });
    } else props.onSubmit(payload);
  }

  return (
    <form noValidate onSubmit={handleSubmit} className={`flex min-w-0 flex-1 flex-col ${creating ? "min-h-0 overflow-hidden" : ""}`} aria-label={creating ? "Create class details" : "Edit class details"}>
      <div className={`flex-1 space-y-5 p-4 sm:p-6 ${creating ? "min-h-0 overflow-y-auto" : ""}`}>
        {creating ? <p className="text-sm text-muted-foreground">Class topics will be generated from the selected training program.</p>
          : form.programId !== original.programId && <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">Changing the training program will replace the class topic list when you save.</p>}
        <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {textFields.filter(({ field }) => field !== "note").map(({ field, label, max }) => (
            <div key={field} className="min-w-0 space-y-1.5"><Label htmlFor={`class-form-${field}`}>{label}{["code", "name", "programId", "academyBrandId", "traineeTypeId", "expectedStartDate", "expectedEndDate"].includes(field) ? " *" : ""}</Label>
              <Input {...inputProps(field)} value={form[field]} maxLength={max} disabled={pending} onChange={(event) => change(field, event.target.value)} />{errorText(field)}
            </div>
          ))}
          {relations.map(({ field, label, name, query }) => {
            const options = (query.data ?? []).filter((option) => option.id != null && option.isActive !== false).map((option) => ({ id: String(option.id), name: option.name }));
            if (original[field] && !options.some((option) => option.id === original[field])) options.push({ id: original[field], name: `${name || original[field]} (current)` });
            return <div key={field} className="min-w-0 space-y-1.5"><Label htmlFor={`class-form-${field}`}>{label}{["code", "name", "programId", "academyBrandId", "traineeTypeId", "expectedStartDate", "expectedEndDate"].includes(field) ? " *" : ""}</Label>
              <Select value={form[field] || "UNSET"} disabled={pending || query.isPending || query.isError} onValueChange={(value) => change(field, value === "UNSET" ? "" : value)}>
                <SelectTrigger {...inputProps(field)} className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent position="popper" className="max-w-[calc(100vw-2rem)]"><SelectItem value="UNSET" disabled={field !== "departmentId" && !!original[field]}>Not set</SelectItem>{options.map((option) => <SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>)}</SelectContent>
              </Select>
              {query.isPending && <p role="status" className="text-xs text-muted-foreground">Loading {label.toLowerCase()}...</p>}
              {query.isError && <div role="alert" className="text-sm text-destructive">Failed to load {label.toLowerCase()}. <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>Retry {label.toLowerCase()}</Button></div>}
              {query.isSuccess && options.length === 0 && <p className="text-xs text-muted-foreground">No active {label.toLowerCase()} options available.</p>}
              {errorText(field)}
            </div>;
          })}
          {visibleDateFields.map(({ field, label }) => <div key={field} className="space-y-1.5"><Label htmlFor={`class-form-${field}`}>{label}{["code", "name", "programId", "academyBrandId", "traineeTypeId", "expectedStartDate", "expectedEndDate"].includes(field) ? " *" : ""}</Label>
            <Input {...inputProps(field)} type="date" value={form[field]} disabled={pending}
              min={field === "expectedStartDate" ? today : field === "expectedEndDate" ? [today, form.expectedStartDate].sort().at(-1) : undefined}
              onChange={(event) => change(field, event.target.value)} />{errorText(field)}</div>)}
          <div className="space-y-1.5"><Label htmlFor="class-form-plannedTraineeCount">Planned Trainee No.</Label>
            <Input {...inputProps("plannedTraineeCount")} inputMode="numeric" pattern="[0-9]*" maxLength={10}
              value={form.plannedTraineeCount} disabled={pending}
              onChange={(event) => { if (/^\d*$/.test(event.target.value)) change("plannedTraineeCount", event.target.value); }} />
            {errorText("plannedTraineeCount")}</div>
          <div className="space-y-1.5"><Label htmlFor="class-form-plannedRevenue">Planned Revenue (VND)</Label><Input {...inputProps("plannedRevenue")} inputMode="numeric" value={form.plannedRevenue} disabled={pending} onChange={(event) => change("plannedRevenue", event.target.value)} />{errorText("plannedRevenue")}</div>
          {booleanFields.map(({ field, label }) => <div key={field} className="space-y-1.5"><Label htmlFor={`class-form-${field}`}>{label}{["code", "name", "programId", "academyBrandId", "traineeTypeId", "expectedStartDate", "expectedEndDate"].includes(field) ? " *" : ""}</Label>
            <Select value={form[field] || "UNSET"} disabled={pending} onValueChange={(value) => change(field, value === "UNSET" ? "" : value)}><SelectTrigger {...inputProps(field)} className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="UNSET" disabled={!!original[field]}>Not set</SelectItem><SelectItem value="true">Yes</SelectItem><SelectItem value="false">No</SelectItem></SelectContent>
            </Select>{errorText(field)}</div>)}
        </div>
        <div className="space-y-1.5"><Label htmlFor="class-form-note">Note</Label><Textarea {...inputProps("note")} rows={4} value={form.note} disabled={pending} onChange={(event) => change("note", event.target.value)} />{errorText("note")}</div>
      </div>
      <footer className="z-10 flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t bg-card p-4 sm:px-6 shrink-0">
        {!creating && <Button type="button" variant="outline" disabled={pending} onClick={onBack}>Back to Class List</Button>}
        <div className="flex items-center gap-2"><Button type="button" variant="outline" disabled={pending} onClick={onCancel}>{creating ? "Cancel" : "Cancel editing"}</Button>
          <Button type="submit" disabled={pending || (!creating && !dirty) || !lookupsReady}>{creating ? (pending ? "Creating..." : "Create Class") : (pending ? "Saving..." : "Save changes")}</Button></div>
      </footer>
    </form>
  );
}
