import type { VoiceFieldSpec, VoiceCatalogOption } from "@/shared/components/voice/voice-field.types";
import type { DepartmentTreeDTO } from "@/features/usermanagement/types";
import type { UserType } from "@/features/usermanagement/types";
import { rulesForUserType } from "@/features/usermanagement/validation/user.validation";
import { validateForm } from "@/shared/validation/form-validation";
import type { ValidationRules } from "@/shared/validation/form-validation";

export type UserVoiceFieldName = "dateOfBirth" | "gender" | "gpa" | "academicStatus" | "experienceYears" | "departmentIds" | "levelIds" | "skillIds" | LegacyUserVoiceFieldName;

export type LegacyUserVoiceFieldName =
  | "firstName"
  | "lastName"
  | "address"
  | "university"
  | "major"
  | "specialization"
  | "degree"
  | "contractType"
  | "bio";

export interface UserVoiceFieldSpec {
  name: UserVoiceFieldName;
  label: string;
  prompt: string;
  inputKind: "short-text" | "long-text";
  defaultMergeMode: "replace" | "append";
  maxLength: number;
  required?: boolean;
}

export interface ResolveUserVoiceFieldsOptions {
  mode: "create" | "edit";
  userType: UserType;
  canEditSubtypeProfile?: boolean;
}

const FIELD_SPECS: Record<LegacyUserVoiceFieldName, UserVoiceFieldSpec> = {
  firstName: {
    name: "firstName",
    label: "First name",
    prompt: "Say the user's first name.",
    inputKind: "short-text",
    defaultMergeMode: "replace",
    maxLength: 100,
    required: true,
  },
  lastName: {
    name: "lastName",
    label: "Last name",
    prompt: "Say the user's last name.",
    inputKind: "short-text",
    defaultMergeMode: "replace",
    maxLength: 100,
  },
  address: {
    name: "address",
    label: "Address",
    prompt: "Say the user's address.",
    inputKind: "long-text",
    defaultMergeMode: "append",
    maxLength: 500,
  },
  university: {
    name: "university",
    label: "University",
    prompt: "Say the user's university.",
    inputKind: "short-text",
    defaultMergeMode: "replace",
    maxLength: 255,
  },
  major: {
    name: "major",
    label: "Major",
    prompt: "Say the user's major.",
    inputKind: "short-text",
    defaultMergeMode: "replace",
    maxLength: 100,
  },
  specialization: {
    name: "specialization",
    label: "Specialization",
    prompt: "Say the instructor's specialization.",
    inputKind: "short-text",
    defaultMergeMode: "replace",
    maxLength: 255,
  },
  degree: {
    name: "degree",
    label: "Degree / qualification",
    prompt: "Say the instructor's degree or qualification.",
    inputKind: "short-text",
    defaultMergeMode: "replace",
    maxLength: 100,
  },
  contractType: {
    name: "contractType",
    label: "Contract type",
    prompt: "Say the instructor's contract type.",
    inputKind: "short-text",
    defaultMergeMode: "replace",
    maxLength: 50,
  },
  bio: {
    name: "bio",
    label: "Biography",
    prompt: "Describe the instructor's biography and teaching background.",
    inputKind: "long-text",
    defaultMergeMode: "append",
    maxLength: 2000,
  },
};

export function getUserVoiceFields({
  mode,
  userType,
  canEditSubtypeProfile = mode === "create",
}: ResolveUserVoiceFieldsOptions): UserVoiceFieldSpec[] {
  const names: LegacyUserVoiceFieldName[] = ["firstName", "lastName"];
  if (mode === "edit") names.push("address");

  if (canEditSubtypeProfile && userType === "TRAINEE") {
    names.push("university", "major");
  }
  if (canEditSubtypeProfile && userType === "INSTRUCTOR") {
    names.push("specialization", "degree", "contractType", "bio");
  }

  return names.map((name) => FIELD_SPECS[name]);
}

export function validateVoiceFieldValue(
  fieldName: UserVoiceFieldName,
  value: string,
  userType: UserType,
): string | null {
  const field = FIELD_SPECS[fieldName as LegacyUserVoiceFieldName];
  if (!field) return "Use Smart Fill to validate this field.";
  const formRules: ValidationRules = rulesForUserType(userType);
  const rule = fieldName === "address" ? { maxLength: 500 } : formRules[fieldName];
  const errors = validateForm(
    { [fieldName]: value },
    { [fieldName]: rule ?? { maxLength: field.maxLength } },
    { [fieldName]: field.label },
  );
  return errors[fieldName]?.[0] ?? null;
}

export interface SmartUserVoiceOptions extends ResolveUserVoiceFieldsOptions {
  departments?: DepartmentTreeDTO[];
  levels?: Array<{id?: string | number; name?: string}>;
  skills?: Array<{id?: string | number; name?: string}>;
  canManageDepartments?: boolean;
  canReadLevels?: boolean;
  canReadSkills?: boolean;
}
export function flattenVoiceDepartments(nodes: DepartmentTreeDTO[]): VoiceCatalogOption[] {
  return nodes.flatMap((node) => [{id: node.id, label: node.name}, ...flattenVoiceDepartments(node.children ?? [])]).slice(0, 500);
}
export function getSmartUserVoiceFields(options: SmartUserVoiceOptions): VoiceFieldSpec<UserVoiceFieldName>[] {
  const fields: VoiceFieldSpec<UserVoiceFieldName>[] = getUserVoiceFields(options).map((field) => ({...field, validate: (value) => typeof value === "string" ? validateVoiceFieldValue(field.name, value, options.userType) : "Invalid text"}));
  const add = (name: UserVoiceFieldName, label: string, inputKind: VoiceFieldSpec["inputKind"], extra: Partial<VoiceFieldSpec<UserVoiceFieldName>> = {}) => fields.push({name,label,prompt: `Enter ${label.toLowerCase()}.`,inputKind,defaultMergeMode:"replace",...extra});
  add("dateOfBirth", "Date of birth", "date");
  if (options.mode === "edit") add("gender", "Gender", "enum", {options:[{id:"MALE",label:"Male"},{id:"FEMALE",label:"Female"},{id:"OTHER",label:"Other"}]});
  if (options.canEditSubtypeProfile ?? options.mode === "create") {
    if (options.userType === "TRAINEE") {
      add("gpa", "GPA", "number", {min:0,max:4});
      add("academicStatus", "Academic status", "enum", {options:["STUDYING","RESERVED","DROPPED_OUT","GRADUATED"].map((id) => ({id,label:id.replaceAll("_", " ")}))});
    }
    if (options.userType === "INSTRUCTOR") add("experienceYears", "Experience years", "number", {min:0,max:80,integer:true});
  }
  if (options.canManageDepartments) add("departmentIds", "Departments", "multi-catalog", {options:flattenVoiceDepartments(options.departments ?? [])});
  const catalog = (items: SmartUserVoiceOptions["levels"]) => (items ?? []).flatMap((item) => item.id != null && item.name ? [{id:item.id,label:item.name}] : []).slice(0,500);
  if (options.canReadLevels) add("levelIds", "Levels", "multi-catalog", {options:catalog(options.levels)});
  if (options.mode === "edit" && options.canReadSkills) add("skillIds", "Skills", "multi-catalog", {options:catalog(options.skills)});
  return fields;
}
