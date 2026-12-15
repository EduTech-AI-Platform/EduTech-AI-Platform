import { validateForm } from "@/shared/validation/form-validation";
import { useFormValidation } from "@/shared/validation/useFormValidation";
import { FormValidationSummary } from "@/shared/validation/FormValidationSummary";
import { instructorProfileRules, rulesForUserType, traineeProfileRules } from "../../validation/user.validation";
import { FieldError } from "@/shared/components/datatable/modal/form/FieldError";
import { departmentApi, levelApi, roleApi, skillApi, userApi } from "@/features/usermanagement/api";
import { trainingClassApi } from "@/features/coursemanagement/api/training-class.api";
import type { TrainingClassSummaryDTO } from "@/features/coursemanagement/types/training-class.types";
import { TraineeCourseEnrollmentSection } from "@/features/usermanagement/components/trainee/TraineeCourseEnrollmentSection";
import type { DepartmentTreeDTO, Gender, LevelDTO, RoleDTO, UserDTO, UserType } from "@/features/usermanagement/types";
import type { SkillDTO } from "@/features/usermanagement/types/skill";
import { MultiRelationSelect } from "@/shared/components/datatable/modal/form/MultiRelationSelect";
import { FormPageScaffold } from "@/shared/components/form/FormPageScaffold";
import { PageScaffold } from "@/shared/components/page/PageScaffold";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import type { FieldSchema } from "@/shared/types";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Award, Briefcase, Building2, GraduationCap, Info, Layers, Mic, Save, ShieldCheck, User as UserIcon, } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { findMatchingRoleId, getUserTypeRoleMismatchWarning, USER_TYPE_INFO } from "./user-type-role.utils";
import type { ValidationRules } from "@/shared/validation/form-validation";
import { toast } from "sonner";
import { VoiceFormAssistant } from "@/features/usermanagement/components/voice/VoiceFormAssistant";
import type { UserVoiceFieldName } from "@/features/usermanagement/components/voice/user-voice-fields";
import { VoiceInputButton } from "@/shared/components/voice/VoiceInputButton";
import { insertDictatedText } from "@/shared/components/voice/text-insert.utils";

const optionPage = { page: 0, size: 500, sort: "name,asc" };
const EMPTY_ROLES: RoleDTO[] = [];
const EMPTY_DEPARTMENTS: DepartmentTreeDTO[] = [];
const EMPTY_LEVELS: LevelDTO[] = [];
const EMPTY_SKILLS: SkillDTO[] = [];
const EMPTY_CLASSES: TrainingClassSummaryDTO[] = [];
type AcademicStatus = "STUDYING" | "RESERVED" | "DROPPED_OUT" | "GRADUATED";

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

const skillField: FieldSchema = {
  name: "skillIds",
  label: "Skills",
  type: "relation",
  relation: {
    api: skillApi,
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

function resolveSingleUserType(user: UserDTO): UserType {
  return user.userType ?? "STAFF";
}

interface UserEditFormProps {
  user: UserDTO;
  roles: RoleDTO[];
  departments: DepartmentTreeDTO[];
  userId: string;
  canManageIdentity: boolean;
  canEditSubtypeProfile: boolean;
  canAssignRoles: boolean;
  canManageDepartments: boolean;
  canReadLevels: boolean;
  canReadSkills: boolean;
}

function UserEditForm({
  user,
  roles,
  departments,
  userId,
  canManageIdentity,
  canEditSubtypeProfile,
  canAssignRoles,
  canManageDepartments,
  canReadLevels,
  canReadSkills,
}: UserEditFormProps) {
  const validation = useFormValidation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState(user.email ?? "");
  const [firstName, setFirstName] = useState(user.firstName ?? "");
  const [lastName, setLastName] = useState(user.lastName ?? "");
  const [dateOfBirth, setDateOfBirth] = useState(user.dateOfBirth ?? "");
  const [phone, setPhone] = useState(user.phone ?? "");
  const [gender, setGender] = useState<Gender | "">(user.gender ?? "");
  const [address, setAddress] = useState(user.address ?? "");
  const [account, setAccount] = useState(user.account ?? "");
  const [userType, setUserType] = useState<UserType>(resolveSingleUserType(user));

  const [university, setUniversity] = useState(user.university ?? "");
  const [major, setMajor] = useState(user.major ?? "");
  const [classIds, setClassIds] = useState<Array<string | number>>(user.classIds ?? []);
  const [gpa, setGpa] = useState(user.gpa !== undefined && user.gpa !== null ? String(user.gpa) : "");
  const [academicStatus, setAcademicStatus] = useState<AcademicStatus>(
    (user.academicStatus as AcademicStatus | undefined) ?? "STUDYING"
  );
  const [enrollmentDate, setEnrollmentDate] = useState(user.enrollmentDate ?? "");
  const [graduationDate, setGraduationDate] = useState(user.graduationDate ?? "");
  const [personalEmail, setPersonalEmail] = useState(user.personalEmail ?? "");
  const [nationalId, setNationalId] = useState(user.nationalId ?? "");
  const [gitlabUsername, setGitlabUsername] = useState(user.gitlabUsername ?? "");

  const [specialization, setSpecialization] = useState(user.specialization ?? "");
  const [degree, setDegree] = useState(user.degree ?? "");
  const [experienceYears, setExperienceYears] = useState(
    user.experienceYears !== undefined && user.experienceYears !== null ? String(user.experienceYears) : ""
  );
  const [contractType, setContractType] = useState(user.contractType ?? "");
  const [bio, setBio] = useState(user.bio ?? "");
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [activeVoiceField, setActiveVoiceField] = useState<UserVoiceFieldName | null>(null);
  const addressRef = useRef<HTMLTextAreaElement>(null);
  const bioRef = useRef<HTMLTextAreaElement>(null);
  const pendingAddressCursor = useRef<number | null>(null);
  const pendingBioCursor = useRef<number | null>(null);

  const [levelIds, setLevelIds] = useState<Array<string | number>>(user.levelIds ?? []);
  const [skillIds, setSkillIds] = useState<Array<string | number>>(user.skillIds ?? []);
  const [roleIds, setRoleIds] = useState<Array<string | number>>(user.roleIds ?? []);
  const [departmentIds, setDepartmentIds] = useState<Array<string | number>>(user.departmentIds ?? []);

  useEffect(() => {
    if (!activeVoiceField) return;
    const field = document.getElementById("user-edit-form")?.querySelector<HTMLElement>(`[name="${activeVoiceField}"]`);
    field?.scrollIntoView?.({ behavior: "smooth", block: "center" });
  }, [activeVoiceField]);

  useLayoutEffect(() => {
    const addressCursor = pendingAddressCursor.current;
    if (addressCursor !== null && addressRef.current) {
      const nextCursor = Math.min(addressCursor, address.length);
      addressRef.current.focus();
      addressRef.current.setSelectionRange(nextCursor, nextCursor);
      pendingAddressCursor.current = null;
    }
    const bioCursor = pendingBioCursor.current;
    if (bioCursor !== null && bioRef.current) {
      const nextCursor = Math.min(bioCursor, bio.length);
      bioRef.current.focus();
      bioRef.current.setSelectionRange(nextCursor, nextCursor);
      pendingBioCursor.current = null;
    }
  }, [address, bio]);

  const levelsQuery = useQuery({
    queryKey: ["user-edit-level-options"],
    queryFn: () => levelApi.getPage({ page: 0, size: 500, sort: "name,asc" }),
    enabled: canReadLevels,
  });
  const skillsQuery = useQuery({
    queryKey: ["user-edit-skill-options"],
    queryFn: () => skillApi.getPage({ page: 0, size: 500, sort: "name,asc" }),
    enabled: canReadSkills,
  });
  const classesQuery = useQuery({
    queryKey: ["user-edit-class-options"],
    queryFn: () => trainingClassApi.getPage({ page: 0, size: 500, sort: "code,asc" }),
    enabled: canManageIdentity && userType === "TRAINEE",
    retry: false,
  });
  const levels = levelsQuery.data?.content ?? levelsQuery.data?.items ?? EMPTY_LEVELS;
  const skills = skillsQuery.data?.content ?? skillsQuery.data?.items ?? EMPTY_SKILLS;
  const classes = (classesQuery.data?.content ?? classesQuery.data?.items ?? EMPTY_CLASSES).map((cls) => ({
    ...cls,
    displayLabel: cls.code && cls.name ? `${cls.code} - ${cls.name}` : (cls.name || cls.code || String(cls.id)),
  }));

  const emailFormatErrors = canManageIdentity && email.trim() ? validateForm({ email }, { email: { required: true, email: true, maxLength: 254 } }) : {};
  const emailFormatValid = canManageIdentity ? !!email.trim() && !emailFormatErrors.email : true;
  const changedEmail = canManageIdentity && email.trim().toLowerCase() !== (user.email ?? "").trim().toLowerCase() ? email.trim() : undefined;
  const changedAccount = canManageIdentity && account.trim().toLowerCase() !== (user.account ?? "").trim().toLowerCase() ? account.trim() : undefined;
  const changedIdentifiers = !!(changedEmail || changedAccount);
  const availabilityQuery = useQuery({ queryKey: ["user-edit-availability", userId, changedEmail, changedAccount], queryFn: () => userApi.checkAvailability(changedEmail, changedAccount), enabled: canManageIdentity && changedIdentifiers && emailFormatValid, placeholderData: () => undefined });
  const identifiersReady = !canManageIdentity || (emailFormatValid && (!changedIdentifiers || (!!availabilityQuery.data && !availabilityQuery.isFetching && !availabilityQuery.isError)));
  const emailTaken = !!changedEmail && availabilityQuery.data?.emailTaken === true;
  const accountTaken = !!changedAccount && availabilityQuery.data?.accountTaken === true;
  const updateMutation = useMutation({
    mutationFn: () => {
      const profile: UserDTO = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        dateOfBirth: dateOfBirth || undefined,
        phone: phone.trim(),
        gender: gender || undefined,
        address: address.trim(),
        ...(canReadLevels ? { levelIds: levelIds.map(Number) } : {}),
        ...(canReadSkills ? { skillIds: skillIds.map(Number) } : {}),
      };
      if (canManageIdentity) {
        Object.assign(profile, {
          email: email.trim(),
          account: account.trim() || undefined,
          userType,
          nationalId: nationalId.trim() || undefined,
          ...(userType === "TRAINEE"
            ? {
                university: university.trim() || undefined,
                major: major.trim() || undefined,
                classIds: classIds.map(Number),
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
        });
      } else if (canEditSubtypeProfile && userType === "TRAINEE") {
        Object.assign(profile, {
          university: university.trim() || undefined,
          major: major.trim() || undefined,
          gpa: gpa ? Number(gpa) : undefined,
          academicStatus,
          enrollmentDate: enrollmentDate || undefined,
          graduationDate: graduationDate.trim() || undefined,
          personalEmail: personalEmail.trim() || undefined,
        });
      } else if (canEditSubtypeProfile && userType === "INSTRUCTOR") {
        Object.assign(profile, {
          specialization: specialization.trim() || undefined,
          degree: degree.trim() || undefined,
          experienceYears: experienceYears ? Number(experienceYears) : undefined,
          contractType: contractType.trim() || undefined,
          bio: bio.trim() || undefined,
        });
      }
      if (canAssignRoles) profile.roleIds = roleIds.map(Number);
      if (canManageDepartments) profile.departmentIds = departmentIds.map(Number);
      return userApi.update(userId, profile);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["user"] });
      toast.success("User updated successfully.");
      navigate("/users", { replace: true });
    },
    onError: (error: unknown) => { validation.capture(error, document.getElementById("user-edit-form")); toast.error(getApiErrorMessage(error, "Could not update the user.")); },
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (updateMutation.isPending) return;
    const rules: ValidationRules = canManageIdentity
      ? { ...rulesForUserType(userType) }
      : {
          firstName: { required: true, maxLength: 100 },
          lastName: { maxLength: 100 },
          dateOfBirth: { required: true },
          phone: { maxLength: 20 },
          address: { maxLength: 500 },
          ...(canEditSubtypeProfile && userType === "TRAINEE" ? traineeProfileRules : {}),
          ...(canEditSubtypeProfile && userType === "INSTRUCTOR" ? instructorProfileRules : {}),
        };
    if (!canAssignRoles) delete rules.roleIds;
    const values = {
      email, firstName, lastName, dateOfBirth, account, userType, levelIds, skillIds, roleIds, departmentIds,
      phone, gender, address, university, major, gpa, academicStatus, enrollmentDate, graduationDate, personalEmail,
      nationalId, gitlabUsername, specialization, degree, experienceYears, contractType, bio,
    };
    if (!validation.check(values, rules, event.currentTarget)) return;
    if (!identifiersReady || emailTaken || accountTaken) return;
    if (canAssignRoles && roleIds.length === 0) {
      toast.error("Assign at least one role to the user.");
      return;
    }
    if (canManageDepartments && !canManageIdentity && departmentIds.length === 0) {
      validation.setErrors({ departmentIds: ["Select at least one department in your assigned scope."] });
      return;
    }
    updateMutation.mutate();
  };

  const fieldErrors: Record<string, string[]> = { ...validation.errors, ...emailFormatErrors, ...(emailTaken ? { email: ["This email is already registered."] } : {}), ...(accountTaken ? { account: ["This account is already registered."] } : {}) };
  const voiceHighlightClass = (name: UserVoiceFieldName) => activeVoiceField === name ? "ring-2 ring-primary ring-offset-2 transition-shadow" : "";
  const canVoiceEditSubtype = canManageIdentity || canEditSubtypeProfile;
  const applyVoiceChanges = (changes: Partial<Record<UserVoiceFieldName, string>>) => {
    const setters: Partial<Record<UserVoiceFieldName, (value: string) => void>> = {
      firstName: setFirstName,
      lastName: setLastName,
      address: setAddress,
    };
    if (canVoiceEditSubtype) {
      Object.assign(setters, {
        university: setUniversity,
        major: setMajor,
        specialization: setSpecialization,
        degree: setDegree,
        contractType: setContractType,
        bio: setBio,
      });
    }
    for (const [fieldName, value] of Object.entries(changes)) {
      const setter = setters[fieldName as UserVoiceFieldName];
      if (value === undefined || !setter) continue;
      setter(value);
      validation.clear(fieldName);
    }
  };
  const handleAddressVoiceTranscript = (chunk: string) => {
    const textarea = addressRef.current;
    const insertion = insertDictatedText(address, chunk, { start: textarea?.selectionStart ?? null, end: textarea?.selectionEnd ?? null }, "cursor");
    pendingAddressCursor.current = insertion.nextCursor;
    setAddress(insertion.value);
    validation.clear("address");
  };
  const handleBioVoiceTranscript = (chunk: string) => {
    const textarea = bioRef.current;
    const insertion = insertDictatedText(bio, chunk, { start: textarea?.selectionStart ?? null, end: textarea?.selectionEnd ?? null }, "cursor");
    pendingBioCursor.current = insertion.nextCursor;
    setBio(insertion.value);
    validation.clear("bio");
  };
  const matchingRoleId = findMatchingRoleId(userType, roles);
  const mismatchWarning = getUserTypeRoleMismatchWarning(userType, roleIds, roles);
  return (
    <FormPageScaffold
      title={`Edit User: ${user.firstName} ${user.lastName}`}
      description="Update personal information, profile details, role permissions, and departmental assignments."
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
      width="form" pathName={{ users: "Users", "users/edit": "Edit user" }} formId="user-edit-form" onSubmit={submit}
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
                type="submit" form="user-edit-form"
                disabled={!identifiersReady || emailTaken || accountTaken || levelsQuery.isFetching || skillsQuery.isFetching || updateMutation.isPending || (canAssignRoles && roleIds.length === 0)}
              >
                <Save className="mr-2 h-4 w-4" />
                {updateMutation.isPending ? "Saving changes…" : "Save changes"}
              </Button>
            </div>
          </>}>
          <FormValidationSummary errors={fieldErrors} />
          {!canManageIdentity && <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">Department scope lets you edit personal and subtype profile fields and move a non-administrative user within your assigned department subtree. Account identity, type, roles and lifecycle remain read-only.</p>}
          {canManageIdentity && emailFormatValid && !identifiersReady && !availabilityQuery.isError && <p role="status" className="text-sm text-muted-foreground">Checking email and account…</p>}
          {canManageIdentity && emailFormatValid && availabilityQuery.isError && <div role="alert" className="text-sm text-destructive">Could not validate email/account. <Button type="button" variant="outline" onClick={() => void availabilityQuery.refetch()}>Retry validation</Button></div>}
          <Card>
            <CardHeader className="border-b pb-4">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                  <UserIcon className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Basic Information</CardTitle>
                  <CardDescription>Identity, contact information, and profile classifications</CardDescription>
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
                    readOnly={!canManageIdentity}
                    required
                    maxLength={254}
                    placeholder="user@example.com"
                  /><FieldError id="email-error" errors={fieldErrors["email"]} />
                </label>

                <label className="space-y-1.5 text-sm font-medium text-foreground block">
                  Account
                  <Input name="account" aria-invalid={!!fieldErrors["account"]?.length} aria-describedby={fieldErrors["account"]?.length ? "account-error" : undefined}
                    value={account}
                    onChange={(event) => { setAccount(event.target.value); validation.clear("account"); }}
                    readOnly={!canManageIdentity}
                    maxLength={100}
                    placeholder="e.g. an.nv"
                  /><FieldError id="account-error" errors={fieldErrors["account"]} />
                </label>

                <label className="space-y-1.5 text-sm font-medium text-foreground block">
                  Phone
                  <Input name="phone" aria-invalid={!!fieldErrors["phone"]?.length} aria-describedby={fieldErrors["phone"]?.length ? "phone-error" : undefined}
                    value={phone}
                    onChange={(event) => { setPhone(event.target.value); validation.clear("phone"); }}
                    maxLength={20}
                    placeholder="e.g. +84 900 000 000"
                  /><FieldError id="phone-error" errors={fieldErrors["phone"]} />
                </label>

                <label className="space-y-1.5 text-sm font-medium text-foreground block">
                  Gender
                  <select
                    name="gender"
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={gender}
                    onChange={(event) => { setGender(event.target.value as Gender | ""); validation.clear("gender"); }}
                  >
                    <option value="">Not specified</option>
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                  </select>
                  <FieldError id="gender-error" errors={fieldErrors["gender"]} />
                </label>

                <div className="space-y-1.5 text-sm font-medium text-foreground block md:col-span-2">
                  <div className="flex items-center justify-between gap-2"><label htmlFor="user-edit-address">Address</label><VoiceInputButton label="Voice input for address" size="sm" onTranscript={handleAddressVoiceTranscript} /></div>
                  <Textarea id="user-edit-address" ref={addressRef} name="address" data-voice-active={activeVoiceField === "address" ? "true" : undefined} className={voiceHighlightClass("address")} aria-invalid={!!fieldErrors["address"]?.length} aria-describedby={fieldErrors["address"]?.length ? "address-error" : undefined}
                    value={address}
                    onChange={(event) => { setAddress(event.target.value); validation.clear("address"); }}
                    maxLength={500}
                    rows={3}
                    placeholder="Enter the user's address"
                  />
                  <FieldError id="address-error" errors={fieldErrors["address"]} />
                </div>

                <label className="space-y-1.5 text-sm font-medium text-foreground block">
                  Date of Birth (DOB) <span className="text-destructive">*</span>
                  <Input name="dateOfBirth" type="date" aria-invalid={!!fieldErrors["dateOfBirth"]?.length} aria-describedby={fieldErrors["dateOfBirth"]?.length ? "dateOfBirth-error" : undefined}
                    value={dateOfBirth}
                    max={new Date().toISOString().split("T")[0]}
                    onChange={(event) => { setDateOfBirth(event.target.value); validation.clear("dateOfBirth"); }}
                    required
                  /><FieldError id="dateOfBirth-error" errors={fieldErrors["dateOfBirth"]} />
                </label>

                {canManageIdentity && <label className="space-y-1.5 text-sm font-medium text-foreground block">
                  National ID (CCCD / CMND)
                  <Input name="nationalId" aria-invalid={!!fieldErrors["nationalId"]?.length} aria-describedby={fieldErrors["nationalId"]?.length ? "nationalId-error" : undefined}
                    value={nationalId}
                    onChange={(e) => { setNationalId(e.target.value); validation.clear("nationalId"); }}
                    placeholder="e.g. 0123456789"
                  /><FieldError id="nationalId-error" errors={fieldErrors["nationalId"]} />
                </label>}

                {canReadLevels && <MultiRelationSelect
                  field={levelField}
                  rel={levelField.relation!}
                  items={levels}
                  value={levelIds}
                  fieldErrors={fieldErrors.levelIds}
                  errorClass={fieldErrors.levelIds ? "border-destructive" : ""}
                  onChange={(value) => { setLevelIds(value); validation.clear("levelIds"); }}
                />}
                {canReadSkills && <MultiRelationSelect
                  field={skillField}
                  rel={skillField.relation!}
                  items={skills}
                  value={skillIds}
                  fieldErrors={fieldErrors.skillIds}
                  errorClass={fieldErrors.skillIds ? "border-destructive" : ""}
                  onChange={(value) => { setSkillIds(value); validation.clear("skillIds"); }}
                />}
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
                  <CardTitle className="text-base font-semibold">Account Type</CardTitle>
                  <CardDescription>Controls which profile fields are shown. System access is managed by assigned roles.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-5 pt-6">
              {canManageIdentity ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  {([
                    { value: "STAFF" as const, icon: Briefcase, color: "text-indigo-500" },
                    { value: "TRAINEE" as const, icon: GraduationCap, color: "text-sky-500" },
                    { value: "INSTRUCTOR" as const, icon: Award, color: "text-amber-500" },
                  ]).map((item) => {
                    const info = USER_TYPE_INFO[item.value];
                    const Icon = item.icon;
                    const isChecked = userType === item.value;
                    return (
                      <label key={item.value} className={"relative flex cursor-pointer flex-col justify-between gap-3 rounded-xl border p-4 transition-all " + (isChecked ? "border-primary bg-primary/5 shadow-xs ring-1 ring-primary/20" : "border-border bg-card hover:border-primary/40 hover:bg-muted/30")}>
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-3">
                            <div className={"rounded-lg p-2 " + (isChecked ? "bg-primary/10 text-primary" : "bg-muted " + item.color)}><Icon className="h-5 w-5" /></div>
                            <div>
                              <span className="text-sm font-semibold text-foreground block">{info.label}</span>
                              <span className="text-xs text-muted-foreground block">{info.description}</span>
                            </div>
                          </div>
                          <input type="radio" name="userType" className="mt-1 h-4 w-4 border-input text-primary accent-primary cursor-pointer" checked={isChecked} onChange={() => setUserType(item.value)} />
                        </div>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2">
                  <Badge variant="outline">{USER_TYPE_INFO[userType].label}</Badge>
                  <p className="text-sm text-muted-foreground">Account type is managed globally and cannot be changed in department scope.</p>
                </div>
              )}
              {userType === "STAFF" && (
                <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-4 text-sm" role="note">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <p>{USER_TYPE_INFO.STAFF.staffProfileNote}</p>
                </div>
              )}
              <FieldError errors={fieldErrors.userType} />
            </CardContent>
          </Card>

          {canAssignRoles ? <Card data-field-name="roleIds" tabIndex={-1} aria-invalid={!!fieldErrors.roleIds?.length}>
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
              {roles.length === 0 ? (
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
                          onChange={() => { setRoleIds((current) => toggleId(current, roleId)); validation.clear("roleIds"); }}
                        />
                        <div className="space-y-0.5 select-none">
                          <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                            {role.name}
                            {matchingRoleId !== null && String(matchingRoleId) === String(roleId) && <Badge variant="secondary">Recommended</Badge>}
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
          </Card> : (
            <Card>
              <CardHeader className="border-b pb-4">
                <CardTitle className="text-base font-semibold">System Roles</CardTitle>
                <CardDescription>Role assignment is read-only here. Use Role Assignments (/user-role-assignments) to change system access.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2 pt-4">
                {(user.roles ?? []).map((role) => <Badge key={role.id} variant="outline">{role.name ?? "Role"}</Badge>)}
                {(user.roles ?? []).length === 0 && <span className="text-sm text-muted-foreground">No roles assigned.</span>}
              </CardContent>
            </Card>
          )}

          {canManageDepartments ? <Card>
            <CardHeader className="border-b pb-4">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Department Assignment</CardTitle>
                  <CardDescription>
                    {canManageIdentity
                      ? "Assign this user to organizational departments (optional)."
                      : "Choose one or more departments in your assigned subtree. At least one is required."}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-6">
              {departments.length === 0 ? (
                <p className="text-sm text-muted-foreground">No departments are available.</p>
              ) : (
                <MultiRelationSelect
                  field={departmentField}
                  rel={departmentField.relation!}
                  items={departments}
                  value={departmentIds}
                  fieldErrors={fieldErrors.departmentIds}
                  errorClass={fieldErrors.departmentIds ? "border-destructive" : ""}
                  onChange={(value) => { setDepartmentIds(value); validation.clear("departmentIds"); }}
                />
              )}
            </CardContent>
          </Card> : (
            <Card>
              <CardHeader className="border-b pb-4">
                <CardTitle className="text-base font-semibold">Department Membership</CardTitle>
                <CardDescription>Membership is read-only in department scope.</CardDescription>
              </CardHeader>
              <CardContent className="pt-4 text-sm text-muted-foreground">
                {user.departmentNames?.join(", ") || "No department assigned."}
              </CardContent>
            </Card>
          )}

          {(userType === "TRAINEE" || userType === "INSTRUCTOR") && (canManageIdentity || canEditSubtypeProfile) && (
            <Card data-field-name="profileDetails">
              <CardHeader className="border-b pb-4">
                <CardTitle className="text-base font-semibold">Profile Details</CardTitle>
                <CardDescription>Additional academic or instructor fields depend on the selected account type.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6 pt-6">
              {userType === "TRAINEE" && (
                <div className="rounded-xl border border-border bg-card p-5 space-y-5">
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
                      {canManageIdentity && <MultiRelationSelect
                        field={classField}
                        rel={classField.relation!}
                        items={classes}
                        value={classIds}
                        fieldErrors={fieldErrors.classIds}
                        errorClass={fieldErrors.classIds ? "border-destructive" : ""}
                        onChange={(value) => { setClassIds(value); validation.clear("classIds"); }}
                      />}
                      <label className="space-y-1.5 text-sm font-medium text-foreground block">
                        Academic Status
                        <select name="academicStatus" aria-invalid={!!fieldErrors["academicStatus"]?.length} aria-describedby={fieldErrors["academicStatus"]?.length ? "academicStatus-error" : undefined}
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                          value={academicStatus}
                          onChange={(e) => { setAcademicStatus(e.target.value as AcademicStatus); validation.clear("academicStatus"); }}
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
                      {canManageIdentity && <label className="space-y-1.5 text-sm font-medium text-foreground block">
                        GitLab Username
                        <Input name="gitlabUsername" aria-invalid={!!fieldErrors["gitlabUsername"]?.length} aria-describedby={fieldErrors["gitlabUsername"]?.length ? "gitlabUsername-error" : undefined}
                          value={gitlabUsername}
                          onChange={(e) => { setGitlabUsername(e.target.value); validation.clear("gitlabUsername"); }}
                          placeholder="e.g. trainee_fpt"
                        /><FieldError id="gitlabUsername-error" errors={fieldErrors["gitlabUsername"]} />
                      </label>}
                    </div>
                  </div>

                  {canManageIdentity && <TraineeCourseEnrollmentSection
                    userId={userId}
                    defaultExpanded={false}
                  />}
                </div>
              )}

              {userType === "INSTRUCTOR" && (
                <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-5 space-y-5 dark:border-amber-900/60 dark:bg-amber-950/20">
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
                      <div className="flex items-center justify-between gap-2"><label htmlFor="user-edit-bio">Biography &amp; Introduction</label><VoiceInputButton label="Voice input for biography" size="sm" onTranscript={handleBioVoiceTranscript} /></div>
                      <Textarea id="user-edit-bio" ref={bioRef} name="bio" data-voice-active={activeVoiceField === "bio" ? "true" : undefined} className={voiceHighlightClass("bio")} aria-invalid={!!fieldErrors["bio"]?.length} aria-describedby={fieldErrors["bio"]?.length ? "bio-error" : undefined}
                        rows={3}
                        value={bio}
                        onChange={(e) => { setBio(e.target.value); validation.clear("bio"); }}
                        placeholder="Brief instructor biography, certifications, and teaching background..."
                      /><FieldError id="bio-error" errors={fieldErrors["bio"]} />
                    </div>
                  </div>
                </div>
              )}

              </CardContent>
            </Card>
          )}

          {voiceOpen ? (
            <VoiceFormAssistant
              open
              onOpenChange={setVoiceOpen}
              mode="edit"
              userType={userType}
              canEditSubtypeProfile={canVoiceEditSubtype}
              currentValues={{
                firstName,
                lastName,
                address,
                ...(canVoiceEditSubtype ? { university, major, specialization, degree, contractType, bio } : {}),
              }}
              onActiveFieldChange={setActiveVoiceField}
              onApply={applyVoiceChanges}
            />
          ) : null}
          </FormPageScaffold>
  );
}

export default function UserEditPage() {
  const { id } = useParams<{ id: string }>();
  const { hasGlobalPermission, hasPermission } = usePermissions();
  const canManageIdentity = hasGlobalPermission("USER_UPDATE");
  const canEditSubtypeProfile = hasPermission("USER_UPDATE");
  const canAssignRoles = hasGlobalPermission("USER_ASSIGN_ROLE");
  const canManageDepartments = hasPermission("USER_UPDATE");
  const canReadLevels = hasPermission("USER_LEVEL_READ");
  const canReadSkills = hasPermission("SKILL_READ");
  const userQuery = useQuery({ queryKey: ["user", id], queryFn: () => userApi.getById(id!), enabled: !!id });
  const rolesQuery = useQuery({ queryKey: ["user-edit-role-options"], queryFn: () => roleApi.getPage(optionPage), enabled: canAssignRoles });
  const departmentsQuery = useQuery({ queryKey: ["user-edit-department-tree"], queryFn: departmentApi.getTree, enabled: canManageDepartments });
  const roles = rolesQuery.data?.content ?? rolesQuery.data?.items ?? EMPTY_ROLES;
  const departments = departmentsQuery.data ?? EMPTY_DEPARTMENTS;

  if (!id || userQuery.isError || (canAssignRoles && rolesQuery.isError) || (canManageDepartments && departmentsQuery.isError)) {
    return (
      <PageScaffold
      title="Edit user" pathName={{ users: "Users", "users/edit": "Edit user" }}>
        <p role="alert" className="p-6 text-sm text-destructive">
          Could not load user data. Please ensure the user exists and you have adequate permissions.
        </p>
      </PageScaffold>
    );
  }

  if (userQuery.isLoading || (canAssignRoles && rolesQuery.isLoading) || (canManageDepartments && departmentsQuery.isLoading) || !userQuery.data) {
    return (
      <PageScaffold
      title="Edit user" pathName={{ users: "Users", "users/edit": "Edit user" }}>
        <p className="p-6 text-sm text-muted-foreground">Loading user…</p>
      </PageScaffold>
    );
  }

  return <UserEditForm
    key={userQuery.data.id}
    user={userQuery.data}
    roles={roles}
    departments={departments}
    userId={id}
    canManageIdentity={canManageIdentity}
    canEditSubtypeProfile={canEditSubtypeProfile}
    canAssignRoles={canAssignRoles}
    canManageDepartments={canManageDepartments}
    canReadLevels={canReadLevels}
    canReadSkills={canReadSkills}
  />;
}
