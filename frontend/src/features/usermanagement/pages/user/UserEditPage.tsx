import { validateForm } from "@/shared/validation/form-validation";
import { useFormValidation } from "@/shared/validation/useFormValidation";
import { FormValidationSummary } from "@/shared/validation/FormValidationSummary";
import { rulesForUserTypes } from "../../validation/user.validation";
import { FieldError } from "@/shared/components/datatable/modal/form/FieldError";
import { departmentApi, levelApi, roleApi, userApi } from "@/features/usermanagement/api";
import { TraineeCourseEnrollmentSection } from "@/features/usermanagement/components/trainee/TraineeCourseEnrollmentSection";
import type { DepartmentTreeDTO, RoleDTO, UserDTO, UserType } from "@/features/usermanagement/types";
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
import { ArrowLeft, Award, Briefcase, Building2, GraduationCap, Layers, Save, ShieldCheck, User as UserIcon, } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";

const optionPage = { page: 0, size: 500, sort: "name,asc" };
const EMPTY_ROLES: RoleDTO[] = [];
const EMPTY_DEPARTMENTS: DepartmentTreeDTO[] = [];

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

function toggleId(ids: number[], id: number): number[] {
  return ids.includes(id) ? ids.filter((current) => current !== id) : [...ids, id];
}

function resolveSingleUserType(user: UserDTO): UserType {
  if (user.userType) return user.userType;
  if (Array.isArray(user.userTypes) && user.userTypes.length > 0) {
    if (user.userTypes.includes("INSTRUCTOR")) return "INSTRUCTOR";
    if (user.userTypes.includes("TRAINEE")) return "TRAINEE";
    return user.userTypes[0];
  }
  return "STAFF";
}

interface UserEditFormProps {
  user: UserDTO;
  roles: RoleDTO[];
  departments: DepartmentTreeDTO[];
  userId: string;
}

function UserEditForm({ user, roles, departments, userId }: UserEditFormProps) {
  const validation = useFormValidation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState(user.email ?? "");
  const [firstName, setFirstName] = useState(user.firstName ?? "");
  const [lastName, setLastName] = useState(user.lastName ?? "");
  const [dateOfBirth, setDateOfBirth] = useState(user.dateOfBirth ?? "");
  const [userCode, setUserCode] = useState(user.userCode ?? "");
  const userType: UserType = resolveSingleUserType(user);
  const userTypes: UserType[] = [userType];

  const [university, setUniversity] = useState(user.university ?? "");
  const [major, setMajor] = useState(user.major ?? "");
  const [currentClass, setCurrentClass] = useState(user.currentClass ?? "");
  const [gpa, setGpa] = useState(user.gpa !== undefined && user.gpa !== null ? String(user.gpa) : "");
  const [academicStatus, setAcademicStatus] = useState<"STUDYING" | "RESERVED" | "DROPPED_OUT" | "GRADUATED">(
    (user.academicStatus as any) ?? "STUDYING"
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

  const [levelId, setLevelId] = useState(user.levelId ? String(user.levelId) : "");
  const [roleIds, setRoleIds] = useState<number[]>(user.roleIds ?? []);
  const [departmentIds, setDepartmentIds] = useState<number[]>(user.departmentIds ?? []);

  const levelsQuery = useQuery({
    queryKey: ["user-edit-level-options"],
    queryFn: () => levelApi.getPage({ page: 0, size: 500, sort: "name,asc" }),
  });
  const levels = levelsQuery.data?.content ?? levelsQuery.data?.items ?? [];

  const emailFormatErrors = email.trim() ? validateForm({ email }, { email: { required: true, email: true, maxLength: 254 } }) : {};
  const emailFormatValid = !!email.trim() && !emailFormatErrors.email;
  const changedEmail = email.trim().toLowerCase() !== (user.email ?? "").trim().toLowerCase() ? email.trim() : undefined;
  const changedCode = userCode.trim().toLowerCase() !== (user.userCode ?? "").trim().toLowerCase() ? userCode.trim() : undefined;
  const changedIdentifiers = !!(changedEmail || changedCode);
  const availabilityQuery = useQuery({ queryKey: ["user-edit-availability", userId, changedEmail, changedCode], queryFn: () => userApi.checkAvailability(changedEmail, changedCode), enabled: changedIdentifiers && emailFormatValid, placeholderData: () => undefined });
  const identifiersReady = emailFormatValid && (!changedIdentifiers || (!!availabilityQuery.data && !availabilityQuery.isFetching && !availabilityQuery.isError));
  const emailTaken = !!changedEmail && availabilityQuery.data?.emailTaken === true;
  const userCodeTaken = !!changedCode && availabilityQuery.data?.userCodeTaken === true;
  const updateMutation = useMutation({
    mutationFn: () => userApi.update(userId, {
      ...user,
      email: email.trim(),
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      dateOfBirth: dateOfBirth || undefined,
      userCode: userCode.trim() || undefined,
      userType,
      userTypes,
      levelId: levelId ? Number(levelId) : undefined,
      ...(userType === "TRAINEE"
        ? {
            university: university.trim() || undefined,
            major: major.trim() || undefined,
            currentClass: currentClass.trim() || undefined,
            gpa: gpa ? Number(gpa) : undefined,
            academicStatus,
            enrollmentDate: enrollmentDate || undefined,
            graduationDate: graduationDate.trim() || undefined,
            personalEmail: personalEmail.trim() || undefined,
            nationalId: nationalId.trim() || undefined,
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
      roleIds,
      departmentIds,
    }),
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
    if (!validation.check({ email, firstName, lastName, dateOfBirth, userCode, userTypes, levelId, roleIds, departmentIds, university, major, currentClass, gpa, academicStatus, enrollmentDate, graduationDate, personalEmail, nationalId, gitlabUsername, specialization, degree, experienceYears, contractType, bio }, rulesForUserTypes(userTypes), event.currentTarget)) return;
    if (!identifiersReady || emailTaken || userCodeTaken) return;
    if (roleIds.length === 0) {
      toast.error("Assign at least one role to the user.");
      return;
    }
    updateMutation.mutate();
  };

  const fieldErrors: Record<string, string[]> = { ...validation.errors, ...emailFormatErrors, ...(emailTaken ? { email: ["This email is already registered."] } : {}), ...(userCodeTaken ? { userCode: ["This user code is already registered."] } : {}) };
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
      width="form" pathName={{ users: "Users", "users/edit": "Edit user" }} formId="user-edit-form" onSubmit={submit} actions={<>
            <span className="text-xs text-muted-foreground">
              <span className="text-destructive font-bold">*</span> Required fields must be completed.
            </span>
            <div className="flex items-center gap-3">
              <Button type="button" variant="outline" onClick={() => navigate("/users")}>
                Cancel
              </Button>
              <Button
                type="submit" form="user-edit-form"
                disabled={!identifiersReady || emailTaken || userCodeTaken || levelsQuery.isLoading || updateMutation.isPending || roleIds.length === 0}
              >
                <Save className="mr-2 h-4 w-4" />
                {updateMutation.isPending ? "Saving changes…" : "Save changes"}
              </Button>
            </div>
          </>}>
          <FormValidationSummary errors={fieldErrors} />
          {emailFormatValid && !identifiersReady && !availabilityQuery.isError && <p role="status" className="text-sm text-muted-foreground">Checking email and user code…</p>}
          {emailFormatValid && availabilityQuery.isError && <div role="alert" className="text-sm text-destructive">Could not validate email/user code. <Button type="button" variant="outline" onClick={() => void availabilityQuery.refetch()}>Retry validation</Button></div>}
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
                  <Input name="firstName" aria-invalid={!!fieldErrors["firstName"]?.length} aria-describedby={fieldErrors["firstName"]?.length ? "firstName-error" : undefined}
                    value={firstName}
                    onChange={(event) => { setFirstName(event.target.value); validation.clear("firstName"); }}
                    required
                    maxLength={100}
                    placeholder="e.g. John"
                  /><FieldError id="firstName-error" errors={fieldErrors["firstName"]} />
                </label>

                <label className="space-y-1.5 text-sm font-medium text-foreground block">
                  Last name
                  <Input name="lastName" aria-invalid={!!fieldErrors["lastName"]?.length} aria-describedby={fieldErrors["lastName"]?.length ? "lastName-error" : undefined}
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
                </label>

                <label className="space-y-1.5 text-sm font-medium text-foreground block">
                  User Code
                  <Input name="userCode" aria-invalid={!!fieldErrors["userCode"]?.length} aria-describedby={fieldErrors["userCode"]?.length ? "userCode-error" : undefined}
                    value={userCode}
                    onChange={(event) => { setUserCode(event.target.value); validation.clear("userCode"); }}
                    maxLength={50}
                    placeholder="e.g. EMP001"
                  /><FieldError id="userCode-error" errors={fieldErrors["userCode"]} />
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
                  System Level
                  <select name="levelId" aria-invalid={!!fieldErrors["levelId"]?.length} aria-describedby={fieldErrors["levelId"]?.length ? "levelId-error" : undefined}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    value={levelId}
                    onChange={(event) => { setLevelId(event.target.value); validation.clear("levelId"); }}
                  >
                    <option value="">No level assigned</option>
                    {levels.map((level) => (
                      <option key={level.id} value={level.id}>
                        {level.name} ({level.type})
                      </option>
                    ))}
                  </select><FieldError id="levelId-error" errors={fieldErrors["levelId"]} />
                </label>
              </div>
            </CardContent>
          </Card>

          <Card data-field-name="userTypes" tabIndex={-1} aria-invalid={!!fieldErrors.userTypes?.length}>
            <CardHeader className="border-b pb-4">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                  <Layers className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">
                    User Type & Profile Details
                  </CardTitle>
                  <CardDescription>
                    User type is fixed after creation and cannot be changed.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6 pt-6">
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  {
                    value: "STAFF" as const,
                    label: "Staff",
                    desc: "Internal staff member & operations",
                    icon: Briefcase,
                    color: "text-indigo-500",
                  },
                  {
                    value: "TRAINEE" as const,
                    label: "Trainee",
                    desc: "Student & enrolled course trainee",
                    icon: GraduationCap,
                    color: "text-sky-500",
                  },
                  {
                    value: "INSTRUCTOR" as const,
                    label: "Instructor",
                    desc: "Teacher, lecturer & course mentor",
                    icon: Award,
                    color: "text-amber-500",
                  },
                ].map((item) => {
                  const isChecked = userType === item.value;
                  const Icon = item.icon;
                  return (
                    <label
                      key={item.value}
                      className={`relative flex cursor-not-allowed flex-col justify-between gap-3 rounded-xl border p-4 transition-all ${
                        isChecked
                          ? "border-primary bg-primary/5 shadow-xs ring-1 ring-primary/20"
                          : "border-border bg-muted/20 opacity-50"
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
                          className="mt-1 h-4 w-4 border-input text-primary accent-primary cursor-not-allowed"
                          checked={isChecked}
                          disabled
                          readOnly
                        />
                      </div>
                    </label>
                  );
                })}
              </div>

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
                        <Input name="university" aria-invalid={!!fieldErrors["university"]?.length} aria-describedby={fieldErrors["university"]?.length ? "university-error" : undefined}
                          value={university}
                          onChange={(e) => { setUniversity(e.target.value); validation.clear("university"); }}
                          placeholder="e.g. FPT University"
                        /><FieldError id="university-error" errors={fieldErrors["university"]} />
                      </label>
                      <label className="space-y-1.5 text-sm font-medium text-foreground block">
                        Major
                        <Input name="major" aria-invalid={!!fieldErrors["major"]?.length} aria-describedby={fieldErrors["major"]?.length ? "major-error" : undefined}
                          value={major}
                          onChange={(e) => { setMajor(e.target.value); validation.clear("major"); }}
                          placeholder="e.g. Software Engineering"
                        /><FieldError id="major-error" errors={fieldErrors["major"]} />
                      </label>
                      <label className="space-y-1.5 text-sm font-medium text-foreground block">
                        Current Class
                        <Input name="currentClass" aria-invalid={!!fieldErrors["currentClass"]?.length} aria-describedby={fieldErrors["currentClass"]?.length ? "currentClass-error" : undefined}
                          value={currentClass}
                          onChange={(e) => { setCurrentClass(e.target.value); validation.clear("currentClass"); }}
                          placeholder="e.g. SE1701"
                        /><FieldError id="currentClass-error" errors={fieldErrors["currentClass"]} />
                      </label>
                      <label className="space-y-1.5 text-sm font-medium text-foreground block">
                        Academic Status
                        <select name="academicStatus" aria-invalid={!!fieldErrors["academicStatus"]?.length} aria-describedby={fieldErrors["academicStatus"]?.length ? "academicStatus-error" : undefined}
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                          value={academicStatus}
                          onChange={(e) => { setAcademicStatus(e.target.value as any); validation.clear("academicStatus"); }}
                        >
                          <option value="STUDYING">Studying</option>
                          <option value="RESERVED">Reserved</option>
                          <option value="DROPPED_OUT">Dropped Out</option>
                          <option value="GRADUATED">Graduated</option>
                        </select><FieldError id="academicStatus-error" errors={fieldErrors["academicStatus"]} />
                      </label>
                      <label className="space-y-1.5 text-sm font-medium text-foreground block">
                        GPA (Scale 10)
                        <Input name="gpa" aria-invalid={!!fieldErrors["gpa"]?.length} aria-describedby={fieldErrors["gpa"]?.length ? "gpa-error" : undefined}
                          type="number"
                          step="0.01"
                          min="0"
                          max="10"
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
                        National ID (CCCD / CMND)
                        <Input name="nationalId" aria-invalid={!!fieldErrors["nationalId"]?.length} aria-describedby={fieldErrors["nationalId"]?.length ? "nationalId-error" : undefined}
                          value={nationalId}
                          onChange={(e) => { setNationalId(e.target.value); validation.clear("nationalId"); }}
                          placeholder="e.g. 0123456789"
                        /><FieldError id="nationalId-error" errors={fieldErrors["nationalId"]} />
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

                  <TraineeCourseEnrollmentSection
                    userId={userId}
                    currentClassName={currentClass}
                    defaultExpanded={false}
                  />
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
                      <Input name="specialization" aria-invalid={!!fieldErrors["specialization"]?.length} aria-describedby={fieldErrors["specialization"]?.length ? "specialization-error" : undefined}
                        value={specialization}
                        onChange={(e) => { setSpecialization(e.target.value); validation.clear("specialization"); }}
                        placeholder="e.g. Full-Stack Java / Cloud Architecture"
                      /><FieldError id="specialization-error" errors={fieldErrors["specialization"]} />
                    </label>
                    <label className="space-y-1.5 text-sm font-medium text-foreground block">
                      Degree / Qualification
                      <Input name="degree" aria-invalid={!!fieldErrors["degree"]?.length} aria-describedby={fieldErrors["degree"]?.length ? "degree-error" : undefined}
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
                      <Input name="contractType" aria-invalid={!!fieldErrors["contractType"]?.length} aria-describedby={fieldErrors["contractType"]?.length ? "contractType-error" : undefined}
                        value={contractType}
                        onChange={(e) => { setContractType(e.target.value); validation.clear("contractType"); }}
                        placeholder="e.g. Full-time, Part-time, Visiting"
                      /><FieldError id="contractType-error" errors={fieldErrors["contractType"]} />
                    </label>
                    <label className="space-y-1.5 text-sm font-medium text-foreground block sm:col-span-2">
                      Biography & Introduction
                      <Textarea name="bio" aria-invalid={!!fieldErrors["bio"]?.length} aria-describedby={fieldErrors["bio"]?.length ? "bio-error" : undefined}
                        rows={3}
                        value={bio}
                        onChange={(e) => { setBio(e.target.value); validation.clear("bio"); }}
                        placeholder="Brief instructor biography, certifications, and teaching background..."
                      /><FieldError id="bio-error" errors={fieldErrors["bio"]} />
                    </label>
                  </div>
                </div>
              )}
            <FieldError errors={fieldErrors.userTypes} /></CardContent>
          </Card>

          <Card data-field-name="roleIds" tabIndex={-1} aria-invalid={!!fieldErrors.roleIds?.length}>
            <CardHeader className="border-b pb-4">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">
                    Roles & Permissions <span className="text-destructive">*</span>
                  </CardTitle>
                  <CardDescription>
                    Assign system roles to grant feature permissions and administrative rights (multiple roles allowed).
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-5 pt-6">
              {roles.length === 0 ? (
                <p className="text-sm text-muted-foreground">No roles are available to assign.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                  {roles.map((role) => {
                    const isSelected = roleIds.includes(Number(role.id));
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
                          onChange={() => setRoleIds((current) => toggleId(current, Number(role.id)))}
                        />
                        <div className="space-y-0.5 select-none">
                          <span className="text-sm font-semibold text-foreground block">{role.name}</span>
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
                  <CardTitle className="text-base font-semibold">Department Assignment</CardTitle>
                  <CardDescription>
                    Assign this user to organizational departments (optional).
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
                  onChange={(value) => setDepartmentIds(value.map(Number))}
                />
              )}
            </CardContent>
          </Card>

          </FormPageScaffold>
  );
}

export default function UserEditPage() {
  const { id } = useParams<{ id: string }>();
  const userQuery = useQuery({ queryKey: ["user", id], queryFn: () => userApi.getById(id!), enabled: !!id });
  const rolesQuery = useQuery({ queryKey: ["user-edit-role-options"], queryFn: () => roleApi.getPage(optionPage) });
  const departmentsQuery = useQuery({ queryKey: ["user-edit-department-tree"], queryFn: departmentApi.getTree });
  const roles = rolesQuery.data?.content ?? rolesQuery.data?.items ?? EMPTY_ROLES;
  const departments = departmentsQuery.data ?? EMPTY_DEPARTMENTS;

  if (!id || userQuery.isError || rolesQuery.isError || departmentsQuery.isError) {
    return (
      <PageScaffold
      title="Edit user" pathName={{ users: "Users", "users/edit": "Edit user" }}>
        <p role="alert" className="p-6 text-sm text-destructive">
          Could not load user data. Please ensure the user exists and you have adequate permissions.
        </p>
      </PageScaffold>
    );
  }

  if (userQuery.isLoading || rolesQuery.isLoading || departmentsQuery.isLoading || !userQuery.data) {
    return (
      <PageScaffold
      title="Edit user" pathName={{ users: "Users", "users/edit": "Edit user" }}>
        <p className="p-6 text-sm text-muted-foreground">Loading user…</p>
      </PageScaffold>
    );
  }

  return <UserEditForm key={userQuery.data.id} user={userQuery.data} roles={roles} departments={departments} userId={id} />;
}
