import type { UserType } from "@/features/usermanagement/types";
import { rulesForUserType } from "@/features/usermanagement/validation/user.validation";
import { validateForm } from "@/shared/validation/form-validation";
import type { ValidationRules } from "@/shared/validation/form-validation";

export type UserVoiceFieldName =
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

const FIELD_SPECS: Record<UserVoiceFieldName, UserVoiceFieldSpec> = {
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
  const names: UserVoiceFieldName[] = ["firstName", "lastName"];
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
  const field = FIELD_SPECS[fieldName];
  const formRules: ValidationRules = rulesForUserType(userType);
  const rule = fieldName === "address" ? { maxLength: 500 } : formRules[fieldName];
  const errors = validateForm(
    { [fieldName]: value },
    { [fieldName]: rule ?? { maxLength: field.maxLength } },
    { [fieldName]: field.label },
  );
  return errors[fieldName]?.[0] ?? null;
}
