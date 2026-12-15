import { validateForm } from "@/shared/validation/form-validation";
import { useFormValidation } from "@/shared/validation/useFormValidation";
import { FormValidationSummary } from "@/shared/validation/FormValidationSummary";
import { rulesForUserType } from "../../validation/user.validation";
import { FieldError } from "@/shared/components/datatable/modal/form/FieldError";
import { departmentApi, levelApi, roleApi, userApi } from "@/features/usermanagement/api";
import { trainingClassApi } from "@/features/coursemanagement/api/training-class.api";
import type { TrainingClassSummaryDTO } from "@/features/coursemanagement/types/training-class.types";
import type { DepartmentTreeDTO, LevelDTO, RoleDTO, UserDTO, UserType } from "@/features/usermanagement/types";
import {
  findMatchingRoleId,
  getUserTypeRoleMismatchWarning,
  resolveNextRoleIdsOnUserTypeChange,
  USER_TYPE_INFO,
} from "./user-type-role.utils";
import { MultiRelationSelect } from "@/shared/components/datatable/modal/form/MultiRelationSelect";
import { FormPageScaffold } from "@/shared/components/form/FormPageScaffold";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import type { FieldSchema } from "@/shared/types";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Award, Briefcase, Building2, CheckCircle2, GraduationCap, Info, Layers, MailPlus, Mic, ShieldCheck, User as UserIcon, } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { toast } from "sonner";
import { VoiceFormAssistant } from "@/features/usermanagement/components/voice/VoiceFormAssistant";
import type { UserVoiceFieldName } from "@/features/usermanagement/components/voice/user-voice-fields";
import { VoiceInputButton } from "@/shared/components/voice/VoiceInputButton";
import { insertDictatedText } from "@/shared/components/voice/text-insert.utils";

const optionPage = { page: 0, size: 500, sort: "name,asc" };
type UserRoleOption = Pick<RoleDTO, "id" | "name" | "description">;
const EMPTY_ROLES: UserRoleOption[] = [];
const EMPTY_DEPARTMENTS: DepartmentTreeDTO[] = [];
const EMPTY_LEVELS: LevelDTO[] = [];
const EMPTY_CLASSES: TrainingClassSummaryDTO[] = [];

const classField: FieldSchema = {
  name: "classIds",
  label: "Classes",
  type: "relation",
  relation: {
    api: trainingClassApi,
    valueField: "id",
    labelField: "displayLabel",
    multiple: true,
  },
};

const levelField: FieldSchema = {
  name: "levelIds",
  label: "System Levels",
  type: "relation",
  relation: {
    api: levelApi,
    valueField: "id",
    labelField: "name",
    multiple: true,
  },
};

const departmentField: FieldSchema = {
  name: "departmentIds",
  label: "Departments",
  type: "relation",
  relation: {
    api: departmentApi,
    valueField: "id",
    labelField: "name",
    multiple: true,
  },
};

function toggleId(ids: Array<string | number>, id: string | number): Array<string | number> {
  const key = String(id);
  return ids.some((current) => String(current) === key)
    ? ids.filter((current) => String(current) !== key)
    : [...ids, id];
}

export default function UserCreatePage() {
  const validation = useFormValidation();
  const { hasGlobalPermission } = usePermissions();
  const isScopedCreate = !hasGlobalPermission("USER_CREATE");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [account, setAccount] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [userType, setUserType] = useState<UserType>("STAFF");
  const [levelIds, setLevelIds] = useState<Array<string | number>>([]);

  // Trainee specific attributes
  const [university, setUniversity] = useState("");
  const [major, setMajor] = useState("");
  const [classIds, setClassIds] = useState<Array<string | number>>([]);
  const [gpa, setGpa] = useState("");
  const [academicStatus, setAcademicStatus] = useState<"STUDYING" | "RESERVED" | "DROPPED_OUT" | "GRADUATED">("STUDYING");
  const [enrollmentDate, setEnrollmentDate] = useState("");
  const [graduationDate, setGraduationDate] = useState("");
  const [personalEmail, setPersonalEmail] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [gitlabUsername, setGitlabUsername] = useState("");

  const [specialization, setSpecialization] = useState("");
  const [degree, setDegree] = useState("");
  const [experienceYears, setExperienceYears] = useState("");
  const [contractType, setContractType] = useState("");
  const [bio, setBio] = useState("");
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [activeVoiceField, setActiveVoiceField] = useState<UserVoiceFieldName | null>(null);
  const bioRef = useRef<HTMLTextAreaElement>(null);
  const pendingBioCursor = useRef<number | null>(null);

  const [roleIds, setRoleIds] = useState<Array<string | number>>([]);
  const [autoSelectedRoleId, setAutoSelectedRoleId] = useState<string | number | null>(null);
  const [departmentIds, setDepartmentIds] = useState<Array<string | number>>([]);
  const [departmentSelectionTouched, setDepartmentSelectionTouched] = useState(false);
  const [availabilityInput, setAvailabilityInput] = useState({ email: "", account: "" });

  useEffect(() => {
    if (!activeVoiceField) return;
    const field = document.getElementById("user-create-form")?.querySelector<HTMLElement>(`[name="${activeVoiceField}"]`);
    field?.scrollIntoView?.({ behavior: "smooth", block: "center" });
  }, [activeVoiceField]);

  useLayoutEffect(() => {
    const cursor = pendingBioCursor.current;
    if (cursor === null || !bioRef.current) return;
    const nextCursor = Math.min(cursor, bio.length);
    bioRef.current.focus();
    bioRef.current.setSelectionRange(nextCursor, nextCursor);
    pendingBioCursor.current = null;
  }, [bio]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setAvailabilityInput({ email: email.trim(), account: account.trim() });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [email, account]);

  const emailFormatErrors = email.trim() ? validateForm({ email }, { email: { required: true, email: true, maxLength: 254 } }) : {};
  const emailFormatValid = !!email.trim() && !emailFormatErrors.email;
  const availabilityQuery = useQuery({
    queryKey: ["user-create-availability", availabilityInput],
    queryFn: () => userApi.checkAvailability(availabilityInput.email, availabilityInput.account),
    enabled: emailFormatValid && availabilityInput.email === email.trim() && Boolean(availabilityInput.email || availabilityInput.account),
    staleTime: 10_000,
  });
  const availabilityMatches = availabilityInput.email === email.trim() && availabilityInput.account === account.trim();
  const identifiersReady = emailFormatValid && availabilityMatches && !!availabilityQuery.data && !availabilityQuery.isFetching && !availabilityQuery.isError;
  const emailTaken = availabilityMatches && availabilityQuery.data?.emailTaken === true;
  const accountTaken = availabilityMatches && availabilityQuery.data?.accountTaken === true;

  const rolesQuery = useQuery({
    queryKey: ["user-create-role-options", isScopedCreate ? "scoped" : "global"],
    queryFn: async (): Promise<UserRoleOption[]> => {
      if (isScopedCreate) return userApi.getAssignableRoles();
      const result = await roleApi.getPage(optionPage);
      return result.content ?? result.items ?? [];
    },
  });
  const departmentsQuery = useQuery({
    queryKey: ["user-create-department-tree"],
    queryFn: departmentApi.getTree,
  });
  const levelsQuery = useQuery({
    queryKey: ["user-create-level-options"],
    queryFn: () => levelApi.getPage({ page: 0, size: 500, sort: "name,asc" }),
  });
  const classesQuery = useQuery({
    queryKey: ["user-create-class-options"],
    queryFn: () => trainingClassApi.getPage({ page: 0, size: 500, sort: "code,asc" }),
    enabled: userType === "TRAINEE",
    retry: false,
  });

  const roles = rolesQuery.data ?? EMPTY_ROLES;
  const matchingRoleId = findMatchingRoleId(userType, roles);
  const mismatchWarning = getUserTypeRoleMismatchWarning(userType, roleIds, roles);
  const departments = departmentsQuery.data ?? EMPTY_DEPARTMENTS;
  const onlyScopedDepartment = isScopedCreate && departments.length === 1 ? departments[0] : undefined;
  const effectiveDepartmentIds = !departmentSelectionTouched && departmentIds.length === 0 && onlyScopedDepartment?.id != null
    ? [onlyScopedDepartment.id]
    : departmentIds;
  const levels = levelsQuery.data?.content ?? levelsQuery.data?.items ?? EMPTY_LEVELS;
  const classes = (classesQuery.data?.content ?? classesQuery.data?.items ?? EMPTY_CLASSES).map((cls) => ({
    ...cls,
    displayLabel: cls.code && cls.name ? `${cls.code} - ${cls.name}` : (cls.name || cls.code || String(cls.id)),
  }));

  const handleUserTypeChange = (nextType: UserType) => {
    setUserType(nextType);
    const nextRoles = resolveNextRoleIdsOnUserTypeChange({
      nextType,
      currentRoleIds: roleIds,
      autoSelectedRoleId,
      roles,
    });
    setRoleIds(nextRoles.roleIds);
    setAutoSelectedRoleId(nextRoles.autoSelectedRoleId);
    if (nextRoles.roleIds.length > 0) validation.clear("roleIds");
  };

  const applyVoiceChanges = (changes: Partial<Record<UserVoiceFieldName, string>>) => {
    const setters: Record<UserVoiceFieldName, (value: string) => void> = {
      firstName: setFirstName,
      lastName: setLastName,
      address: () => undefined,
      university: setUniversity,
      major: setMajor,
      specialization: setSpecialization,
      degree: setDegree,
      contractType: setContractType,
      bio: setBio,
    };
    for (const [fieldName, value] of Object.entries(changes)) {
      if (value === undefined) continue;
      setters[fieldName as UserVoiceFieldName](value);
      validation.clear(fieldName);
    }
  };

  const handleBioVoiceTranscript = (chunk: string) => {
    const textarea = bioRef.current;
    const insertion = insertDictatedText(
      bio,
      chunk,
      { start: textarea?.selectionStart ?? null, end: textarea?.selectionEnd ?? null },
      "cursor",
    );
    pendingBioCursor.current = insertion.nextCursor;
    setBio(insertion.value);
    validation.clear("bio");
  };

  const createUser = useMutation({
    mutationFn: (request: UserDTO) => userApi.create(request),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["user"] });
      toast.success("User created. An invitation has been sent to set up their password.");
      navigate("/users", { replace: true });
    },
    onError: (error: unknown) => {
      validation.capture(error, document.getElementById("user-create-form"));
      toast.error(getApiErrorMessage(error, "Could not create the user."));
    },
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (createUser.isPending) return;
    if (!validation.check({ email, firstName, lastName, dateOfBirth, account, userType, levelIds, roleIds, departmentIds: effectiveDepartmentIds, university, major, gpa, academicStatus, enrollmentDate, graduationDate, personalEmail, nationalId, gitlabUsername, specialization, degree, experienceYears, contractType, bio }, rulesForUserType(userType), event.currentTarget)) return;
    if (isScopedCreate && effectiveDepartmentIds.length === 0) {
      validation.setErrors({ departmentIds: ["Select at least one department in your assigned scope."] });
      return;
    }
    if (!identifiersReady) { validation.setErrors({ _form: ["Please wait for identifier validation to finish, or retry if it failed."] }); return; }
    if (emailTaken || accountTaken) {
      return;
    }
    if (roleIds.length === 0) {
      toast.error("Assign at least one role to the user.");
      return;
    }
    createUser.mutate({
      email: email.trim(),
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      dateOfBirth: dateOfBirth || undefined,
      ...(account.trim() ? { account: account.trim() } : {}),
      userType,
      levelIds: levelIds.map(Number),
      nationalId: nationalId.trim() || undefined,
      ...(userType === "TRAINEE"
        ? {
            university: university.trim() || undefined,
            major: major.trim() || undefined,
            classIds: classIds.length > 0 ? classIds.map(Number) : undefined,
            gpa: gpa ? Number(gpa) : undefined,
            academicStatus,
            enrollmentDate: enrollmentDate || undefined,
            graduationDate: graduationDate.trim() || undefined,
            personalEmail: personalEmail.trim() || undefined,
            gitlabUsername: gitlabUsername.trim() || undefined,
          }
        : {}),
      ...(userType === "INSTRUCTOR"
        ? {
            specialization: specialization.trim() || undefined,
            degree: degree.trim() || undefined,
            experienceYears: experienceYears ? Number(experienceYears) : undefined,
            contractType: contractType.trim() || undefined,
            bio: bio.trim() || undefined,
          }
        : {}),
      roleIds: roleIds.map(Number),
      departmentIds: effectiveDepartmentIds.map(Number),
    });
  };

  const loadingOptions = rolesQuery.isLoading || departmentsQuery.isLoading || levelsQuery.isLoading;
  const optionsFailed = rolesQuery.isError || departmentsQuery.isError || levelsQuery.isError;

  const fieldErrors: Record<string, string[]> = { ...validation.errors, ...emailFormatErrors, ...(emailTaken ? { email: ["This email is already registered."] } : {}), ...(accountTaken ? { account: ["This account is already registered."] } : {}) };
  const voiceHighlightClass = (name: UserVoiceFieldName) => activeVoiceField === name ? "ring-2 ring-primary ring-offset-2 transition-shadow" : "";
  return (
    <FormPageScaffold
      title="Create New User"
      description="Fill in personal credentials, select a user type, assign roles, and organizational departments."
      leading={<Button
            type="button"
            variant="outline"
            size="icon"
            className="h-9 w-9 shrink-0"
            aria-label="Back to users"
            onClick={() => navigate("/users")}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>}
      width="form" pathName={{ users: "Users", "users/create": "Create user" }} formId="user-create-form" onSubmit={submit}
      headerActions={<Button type="button" variant="outline" onClick={() => setVoiceOpen(true)}><Mic className="mr-2 h-4 w-4" />Voice input</Button>}
      actions={<>
            <span className="text-xs text-muted-foreground">
              <span className="text-destructive font-bold">*</span> Required fields must be completed.
            </span>
            <div className="flex items-center gap-3">
              <Button type="button" variant="outline" onClick={() => navigate("/users")}>
                Cancel
              </Button>
              <Button
                type="submit" form="user-create-form"
                disabled={
                  !identifiersReady ||
                  loadingOptions ||
                  optionsFailed ||
                  roles.length === 0 ||
                  roleIds.length === 0 ||
                  createUser.isPending ||
                  emailTaken ||
                  accountTaken
                }
              >
                <MailPlus className="mr-2 h-4 w-4" />
                {createUser.isPending ? "Creating User…" : "Create and send invitation"}
              </Button>
            </div>
          </>}>
          <FormValidationSummary errors={fieldErrors} />
          {emailFormatValid && !identifiersReady && !availabilityQuery.isError && (email.trim() || account.trim()) && <p role="status" className="text-sm text-muted-foreground">Checking email and account…</p>}
          {emailFormatValid && availabilityQuery.isError && <div role="alert" className="text-sm text-destructive">Could not validate email/account. <Button type="button" variant="outline" onClick={() => void availabilityQuery.refetch()}>Retry validation</Button></div>}
          {/* Card 1: Basic Information */}
          <Card>
            <CardHeader className="border-b pb-4">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                  <UserIcon className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Basic Information</CardTitle>
                  <CardDescription>Core identity, contact information, and hierarchy level</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="grid gap-5 md:grid-cols-2">
                <label className="space-y-1.5 text-sm font-medium text-foreground block">
                  First name <span className="text-destructive">*</span>
                  <Input name="firstName" data-voice-active={activeVoiceField === "firstName" ? "true" : undefined} className={voiceHighlightClass("firstName")} aria-invalid={!!fieldErrors["firstName"]?.length} aria-describedby={fieldErrors["firstName"]?.length ? "firstName-error" : undefined}
                    value={firstName}
                    onChange={(event) => { setFirstName(event.target.value); validation.clear("firstName"); }}
                    required
                    maxLength={100}
                    placeholder="e.g. John"
                  /><FieldError id="firstName-error" errors={fieldErrors["firstName"]} />
                </label>

                <label className="space-y-1.5 text-sm font-medium text-foreground block">
                  Last name
                  <Input name="lastName" data-voice-active={activeVoiceField === "lastName" ? "true" : undefined} className={voiceHighlightClass("lastName")} aria-invalid={!!fieldErrors["lastName"]?.length} aria-describedby={fieldErrors["lastName"]?.length ? "lastName-error" : undefined}
                    value={lastName}
                    onChange={(event) => { setLastName(event.target.value); validation.clear("lastName"); }}
                    maxLength={100}
                    placeholder="e.g. Doe"
                  /><FieldError id="lastName-error" errors={fieldErrors["lastName"]} />
                </label>

                <label className="space-y-1.5 text-sm font-medium text-foreground block">
                  Work Email <span className="text-destructive">*</span>
                  <Input name="email" aria-invalid={!!fieldErrors["email"]?.length} aria-describedby={fieldErrors["email"]?.length ? "email-error" : undefined}
                    type="email"
                    value={email}
                    onChange={(event) => { setEmail(event.target.value); validation.clear("email"); }}
                    required
                    maxLength={254}
                    placeholder="user@example.com"
                  /><FieldError id="email-error" errors={fieldErrors["email"]} />
                  {emailTaken ? null : email.trim() && identifiersReady && availabilityQuery.data?.emailTaken === false ? (
                    <p className="text-xs font-normal text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" /> Email is available
                    </p>
                  ) : null}
                </label>

                <label className="space-y-1.5 text-sm font-medium text-foreground block">
                  Account
                  <Input name="account" aria-invalid={!!fieldErrors["account"]?.length} aria-describedby={fieldErrors["account"]?.length ? "account-error" : undefined}
                    value={account}
                    onChange={(event) => { setAccount(event.target.value); validation.clear("account"); }}
                    maxLength={100}
                    placeholder="e.g. an.nv"
                  /><FieldError id="account-error" errors={fieldErrors["account"]} />
                </label>

                <label className="space-y-1.5 text-sm font-medium text-foreground block">
                  Date of Birth (DOB) <span className="text-destructive">*</span>
                  <Input name="dateOfBirth" type="date" aria-invalid={!!fieldErrors["dateOfBirth"]?.length} aria-describedby={fieldErrors["dateOfBirth"]?.length ? "dateOfBirth-error" : undefined}
                    value={dateOfBirth}
                    max={new Date().toISOString().split("T")[0]}
                    onChange={(event) => { setDateOfBirth(event.target.value); validation.clear("dateOfBirth"); }}
                    required
                  /><FieldError id="dateOfBirth-error" errors={fieldErrors["dateOfBirth"]} />
                </label>

                <label className="space-y-1.5 text-sm font-medium text-foreground block">
                  National ID (CCCD / CMND)
                  <Input name="nationalId" aria-invalid={!!fieldErrors["nationalId"]?.length} aria-describedby={fieldErrors["nationalId"]?.length ? "nationalId-error" : undefined}
                    value={nationalId}
                    onChange={(e) => { setNationalId(e.target.value); validation.clear("nationalId"); }}
                    placeholder="e.g. 0123456789"
                  /><FieldError id="nationalId-error" errors={fieldErrors["nationalId"]} />
                </label>

                <MultiRelationSelect
                  field={levelField}
                  rel={levelField.relation!}
                  items={levels}
                  value={levelIds}
                  fieldErrors={fieldErrors.levelIds}
                  errorClass={fieldErrors.levelIds ? "border-destructive" : ""}
                  onChange={(value) => { setLevelIds(value); validation.clear("levelIds"); }}
                />
              </div>
            </CardContent>
          </Card>

          <Card data-field-name="userType" tabIndex={-1} aria-invalid={!!fieldErrors.userType?.length}>
            <CardHeader className="border-b pb-4">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                  <Layers className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">
                    Account Type
                  </CardTitle>
                  <CardDescription>
                    Controls which profile fields are stored. System access is controlled by System Roles below.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6 pt-6">
              {/* Type cards */}
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  {
                    value: "STAFF" as const,
                    label: USER_TYPE_INFO.STAFF.label,
                    desc: USER_TYPE_INFO.STAFF.description,
                    icon: Briefcase,
                    color: "text-indigo-500",
                  },
                  {
                    value: "TRAINEE" as const,
                    label: USER_TYPE_INFO.TRAINEE.label,
                    desc: USER_TYPE_INFO.TRAINEE.description,
                    icon: GraduationCap,
                    color: "text-sky-500",
                  },
                  {
                    value: "INSTRUCTOR" as const,
                    label: USER_TYPE_INFO.INSTRUCTOR.label,
                    desc: USER_TYPE_INFO.INSTRUCTOR.description,
                    icon: Award,
                    color: "text-amber-500",
                  },
                ].map((item) => {
                  const isChecked = userType === item.value;
                  const Icon = item.icon;
                  return (
                    <label
                      key={item.value}
                      className={`relative flex cursor-pointer flex-col justify-between gap-3 rounded-xl border p-4 transition-all ${
                        isChecked
                          ? "border-primary bg-primary/5 shadow-xs ring-1 ring-primary/20"
                          : "border-border bg-card hover:border-primary/40 hover:bg-muted/30"
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`rounded-lg p-2 ${isChecked ? "bg-primary/10 text-primary" : "bg-muted " + item.color}`}>
                            <Icon className="h-5 w-5" />
                          </div>
                          <div>
                            <span className="text-sm font-semibold text-foreground block">{item.label}</span>
                            <span className="text-xs text-muted-foreground block">{item.desc}</span>
                          </div>
                        </div>
                        <input
                          type="radio"
                          name="userType"
                          className="mt-1 h-4 w-4 border-input text-primary accent-primary cursor-pointer"
                          checked={isChecked}
                          onChange={() => handleUserTypeChange(item.value)}
                        />
                      </div>
                    </label>
                  );
                })}
              </div>



              {userType === "STAFF" && (
                <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-4 text-sm" role="note">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="space-y-1">
                    <p>{USER_TYPE_INFO.STAFF.staffProfileNote}</p>
                    {isScopedCreate && (
                      <p className="text-muted-foreground">Department admins can only assign non-administrative roles in their scope.</p>
                    )}
                  </div>
                </div>
              )}
            <FieldError errors={fieldErrors.userType} /></CardContent>
          </Card>

          <Card data-field-name="roleIds" tabIndex={-1} aria-invalid={!!fieldErrors.roleIds?.length}>
            <CardHeader className="border-b pb-4">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">
                    System Roles <span className="text-destructive">*</span>
                  </CardTitle>
                  <CardDescription>
                    Assign one or more roles to grant menu and API access. Permissions are managed per role under Roles.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-5 pt-6">
              {mismatchWarning && (
                <div role="status" className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>{mismatchWarning}</p>
                </div>
              )}
              {rolesQuery.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading available roles…</p>
              ) : roles.length === 0 ? (
                <p className="text-sm text-muted-foreground">No roles are available to assign.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                  {roles.map((role) => {
                    const roleId = role.id;
                    if (roleId == null) return null;
                    const isSelected = roleIds.some((id) => String(id) === String(roleId));
                    return (
                      <label
                        key={role.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-all ${
                          isSelected
                            ? "border-primary bg-primary/5 shadow-xs ring-1 ring-primary/20 text-foreground"
                            : "border-border bg-card hover:border-primary/40 hover:bg-muted/30 text-muted-foreground"
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="mt-0.5 h-4 w-4 rounded border-input text-primary accent-primary cursor-pointer"
                          checked={isSelected}
                          onChange={() => { setAutoSelectedRoleId(null); setRoleIds((current) => toggleId(current, roleId)); validation.clear("roleIds"); }}
                        />
                        <div className="space-y-0.5 select-none">
                          <span className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-foreground">{role.name}</span>
                            {matchingRoleId === roleId && <Badge variant="secondary">Recommended</Badge>}
                          </span>
                          {role.description ? (
                            <span className="text-xs text-muted-foreground block line-clamp-1">{role.description}</span>
                          ) : null}
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            <FieldError errors={fieldErrors.roleIds} /></CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b pb-4">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">
                    Department Assignment {isScopedCreate && <span className="text-destructive">*</span>}
                  </CardTitle>
                  <CardDescription>
                    {isScopedCreate
                      ? "Scoped to your assigned department and sub-departments. At least one department is required."
                      : "Assign this user to organizational departments (optional)."}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-6">
              {departmentsQuery.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading departments…</p>
              ) : departments.length === 0 ? (
                <p className="text-sm text-muted-foreground">No departments are available.</p>
              ) : (
                <MultiRelationSelect
                  field={{ ...departmentField, label: isScopedCreate ? "Departments *" : departmentField.label }}
                  rel={departmentField.relation!}
                  items={departments}
                  value={effectiveDepartmentIds}
                  fieldErrors={fieldErrors.departmentIds}
                  errorClass={fieldErrors.departmentIds ? "border-destructive" : ""}
                  onChange={(value) => { setDepartmentSelectionTouched(true); setDepartmentIds(value); validation.clear("departmentIds"); }}
                />
              )}
            </CardContent>
          </Card>

              {userType === "TRAINEE" && (
                <Card>
                  <CardContent className="space-y-5 pt-6">
                  <div className="flex items-center justify-between border-b border-border pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="rounded-lg bg-primary/10 p-2 text-primary">
                        <GraduationCap className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-foreground">
                          Trainee Profile
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          Academic history, class enrollment, and student credentials.
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="border-border text-foreground">
                      Trainee
                    </Badge>
                  </div>

                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Academic Information
                    </h4>
                    <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
                      <label className="space-y-1.5 text-sm font-medium text-foreground block">
                        University / School
                        <Input name="university" data-voice-active={activeVoiceField === "university" ? "true" : undefined} className={voiceHighlightClass("university")} aria-invalid={!!fieldErrors["university"]?.length} aria-describedby={fieldErrors["university"]?.length ? "university-error" : undefined}
                          value={university}
                          onChange={(e) => { setUniversity(e.target.value); validation.clear("university"); }}
                          placeholder="e.g. FPT University"
                        /><FieldError id="university-error" errors={fieldErrors["university"]} />
                      </label>
                      <label className="space-y-1.5 text-sm font-medium text-foreground block">
                        Major
                        <Input name="major" data-voice-active={activeVoiceField === "major" ? "true" : undefined} className={voiceHighlightClass("major")} aria-invalid={!!fieldErrors["major"]?.length} aria-describedby={fieldErrors["major"]?.length ? "major-error" : undefined}
                          value={major}
                          onChange={(e) => { setMajor(e.target.value); validation.clear("major"); }}
                          placeholder="e.g. Software Engineering"
                        /><FieldError id="major-error" errors={fieldErrors["major"]} />
                      </label>
                      <MultiRelationSelect
                        field={classField}
                        rel={classField.relation!}
                        items={classes}
                        value={classIds}
                        fieldErrors={fieldErrors.classIds}
                        errorClass={fieldErrors.classIds ? "border-destructive" : ""}
                        onChange={(value) => { setClassIds(value); validation.clear("classIds"); }}
                      />
                      <label className="space-y-1.5 text-sm font-medium text-foreground block">
                        Academic Status
                        <select name="academicStatus" aria-invalid={!!fieldErrors["academicStatus"]?.length} aria-describedby={fieldErrors["academicStatus"]?.length ? "academicStatus-error" : undefined}
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                          value={academicStatus}
                          onChange={(e) => { setAcademicStatus(e.target.value as typeof academicStatus); validation.clear("academicStatus"); }}
                        >
                          <option value="STUDYING">Studying</option>
                          <option value="RESERVED">Reserved</option>
                          <option value="DROPPED_OUT">Dropped Out</option>
                          <option value="GRADUATED">Graduated</option>
                        </select><FieldError id="academicStatus-error" errors={fieldErrors["academicStatus"]} />
                      </label>
                      <label className="space-y-1.5 text-sm font-medium text-foreground block">
                        GPA (Scale 4)
                        <Input name="gpa" aria-invalid={!!fieldErrors["gpa"]?.length} aria-describedby={fieldErrors["gpa"]?.length ? "gpa-error" : undefined}
                          type="number"
                          step="0.01"
                          min="0"
                          max="4"
                          value={gpa}
                          onChange={(e) => { setGpa(e.target.value); validation.clear("gpa"); }}
                          placeholder="e.g. 3.50"
                        /><FieldError id="gpa-error" errors={fieldErrors["gpa"]} />
                      </label>
                    </div>
                  </div>

                  <div className="space-y-3 pt-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Personal & Identification
                    </h4>
                    <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
                      <label className="space-y-1.5 text-sm font-medium text-foreground block">
                        Enrollment Date
                        <Input name="enrollmentDate" aria-invalid={!!fieldErrors["enrollmentDate"]?.length} aria-describedby={fieldErrors["enrollmentDate"]?.length ? "enrollmentDate-error" : undefined}
                          type="date"
                          value={enrollmentDate}
                          onChange={(e) => { setEnrollmentDate(e.target.value); validation.clear("enrollmentDate"); }}
                        /><FieldError id="enrollmentDate-error" errors={fieldErrors["enrollmentDate"]} />
                      </label>
                      <label className="space-y-1.5 text-sm font-medium text-foreground block">
                        Graduation Date
                        <Input name="graduationDate" aria-invalid={!!fieldErrors["graduationDate"]?.length} aria-describedby={fieldErrors["graduationDate"]?.length ? "graduationDate-error" : undefined}
                          value={graduationDate}
                          onChange={(e) => { setGraduationDate(e.target.value); validation.clear("graduationDate"); }}
                          placeholder="e.g. 2026-06"
                        /><FieldError id="graduationDate-error" errors={fieldErrors["graduationDate"]} />
                      </label>
                      <label className="space-y-1.5 text-sm font-medium text-foreground block">
                        Personal Email
                        <Input name="personalEmail" aria-invalid={!!fieldErrors["personalEmail"]?.length} aria-describedby={fieldErrors["personalEmail"]?.length ? "personalEmail-error" : undefined}
                          type="email"
                          value={personalEmail}
                          onChange={(e) => { setPersonalEmail(e.target.value); validation.clear("personalEmail"); }}
                          placeholder="personal@gmail.com"
                        /><FieldError id="personalEmail-error" errors={fieldErrors["personalEmail"]} />
                      </label>
                      <label className="space-y-1.5 text-sm font-medium text-foreground block">
                        GitLab Username
                        <Input name="gitlabUsername" aria-invalid={!!fieldErrors["gitlabUsername"]?.length} aria-describedby={fieldErrors["gitlabUsername"]?.length ? "gitlabUsername-error" : undefined}
                          value={gitlabUsername}
                          onChange={(e) => { setGitlabUsername(e.target.value); validation.clear("gitlabUsername"); }}
                          placeholder="e.g. trainee_fpt"
                        /><FieldError id="gitlabUsername-error" errors={fieldErrors["gitlabUsername"]} />
                      </label>
                    </div>
                  </div>
                </CardContent>
                </Card>
              )}

              {userType === "INSTRUCTOR" && (
                <Card>
                  <CardContent className="space-y-5 pt-6">
                  <div className="flex items-center justify-between border-b border-amber-200/60 pb-3 dark:border-amber-900/40">
                    <div className="flex items-center gap-2.5">
                      <div className="rounded-lg bg-amber-500/10 p-2 text-amber-600 dark:text-amber-400">
                        <Award className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                          Instructor Profile
                        </h3>
                        <p className="text-xs text-amber-700/80 dark:text-amber-400/80">
                          Professional specialization, teaching experience, and credentials.
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="border-amber-300 text-amber-700 dark:border-amber-700 dark:text-amber-300">
                      Instructor
                    </Badge>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="space-y-1.5 text-sm font-medium text-foreground block">
                      Specialization
                      <Input name="specialization" data-voice-active={activeVoiceField === "specialization" ? "true" : undefined} className={voiceHighlightClass("specialization")} aria-invalid={!!fieldErrors["specialization"]?.length} aria-describedby={fieldErrors["specialization"]?.length ? "specialization-error" : undefined}
                        value={specialization}
                        onChange={(e) => { setSpecialization(e.target.value); validation.clear("specialization"); }}
                        placeholder="e.g. Full-Stack Java / Cloud Architecture"
                      /><FieldError id="specialization-error" errors={fieldErrors["specialization"]} />
                    </label>
                    <label className="space-y-1.5 text-sm font-medium text-foreground block">
                      Degree / Qualification
                      <Input name="degree" data-voice-active={activeVoiceField === "degree" ? "true" : undefined} className={voiceHighlightClass("degree")} aria-invalid={!!fieldErrors["degree"]?.length} aria-describedby={fieldErrors["degree"]?.length ? "degree-error" : undefined}
                        value={degree}
                        onChange={(e) => { setDegree(e.target.value); validation.clear("degree"); }}
                        placeholder="e.g. Master of Computer Science"
                      /><FieldError id="degree-error" errors={fieldErrors["degree"]} />
                    </label>
                    <label className="space-y-1.5 text-sm font-medium text-foreground block">
                      Experience in Years
                      <Input name="experienceYears" aria-invalid={!!fieldErrors["experienceYears"]?.length} aria-describedby={fieldErrors["experienceYears"]?.length ? "experienceYears-error" : undefined}
                        type="number"
                        min="0"
                        value={experienceYears}
                        onChange={(e) => { setExperienceYears(e.target.value); validation.clear("experienceYears"); }}
                        placeholder="e.g. 5"
                      /><FieldError id="experienceYears-error" errors={fieldErrors["experienceYears"]} />
                    </label>
                    <label className="space-y-1.5 text-sm font-medium text-foreground block">
                      Contract Type
                      <Input name="contractType" data-voice-active={activeVoiceField === "contractType" ? "true" : undefined} className={voiceHighlightClass("contractType")} aria-invalid={!!fieldErrors["contractType"]?.length} aria-describedby={fieldErrors["contractType"]?.length ? "contractType-error" : undefined}
                        value={contractType}
                        onChange={(e) => { setContractType(e.target.value); validation.clear("contractType"); }}
                        placeholder="e.g. Full-time, Part-time, Visiting"
                      /><FieldError id="contractType-error" errors={fieldErrors["contractType"]} />
                    </label>
                    <div className="space-y-1.5 text-sm font-medium text-foreground block sm:col-span-2">
                      <div className="flex items-center justify-between gap-2"><label htmlFor="user-create-bio">Biography &amp; Introduction</label><VoiceInputButton label="Voice input for biography" size="sm" onTranscript={handleBioVoiceTranscript} /></div>
                      <Textarea id="user-create-bio" ref={bioRef} name="bio" data-voice-active={activeVoiceField === "bio" ? "true" : undefined} className={voiceHighlightClass("bio")} aria-invalid={!!fieldErrors["bio"]?.length} aria-describedby={fieldErrors["bio"]?.length ? "bio-error" : undefined}
                        rows={3}
                        value={bio}
                        onChange={(e) => { setBio(e.target.value); validation.clear("bio"); }}
                        placeholder="Brief instructor biography, certifications, and teaching background..."
                      /><FieldError id="bio-error" errors={fieldErrors["bio"]} />
                    </div>
                  </div>
                </CardContent>
                </Card>
              )}

          {optionsFailed ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive flex items-center gap-2">
              <Info className="h-4 w-4 shrink-0" />
              <span>Could not load roles or departments. Check your permissions and retry.</span>
            </div>
          ) : null}

          {voiceOpen ? (
            <VoiceFormAssistant
              open
              onOpenChange={setVoiceOpen}
              mode="create"
              userType={userType}
              currentValues={{ firstName, lastName, university, major, specialization, degree, contractType, bio }}
              onActiveFieldChange={setActiveVoiceField}
              onApply={applyVoiceChanges}
            />
          ) : null}
          </FormPageScaffold>
  );
}
