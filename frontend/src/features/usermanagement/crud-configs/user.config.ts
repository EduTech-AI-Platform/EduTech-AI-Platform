import { withUserManagementValidation } from "@/features/usermanagement/validation/schema-validation";
import { departmentApi, levelApi, roleApi, skillApi, userApi } from "@/features/usermanagement/api";
import { UserMoreActions } from "@/features/usermanagement/components/user-actions/UserMoreActions";
import { userManagementListApi } from "@/features/usermanagement/api/user.api";
import { UserImportAction } from "@/features/usermanagement/components/import/UserImportAction";
import UserCreatePage from "@/features/usermanagement/pages/user/UserCreatePage";
import UserEditPage from "@/features/usermanagement/pages/user/UserEditPage";
import { UserDetailExtraContent } from "@/features/usermanagement/pages/user/UserImportActions";
import { auditableFieldsSchema, type EntityConfig, type EntitySchema, type FieldSchema, } from "@/shared/types";
import { createElement } from "react";

const userTypeOptions = [
  { label: "Staff", value: "STAFF" },
  { label: "Trainee", value: "TRAINEE" },
  { label: "Instructor", value: "INSTRUCTOR" },
];

const genderOptions = [
  { label: "Male", value: "MALE" },
  { label: "Female", value: "FEMALE" },
  { label: "Other", value: "OTHER" },
];

const statusOptions = [
  { label: "Invited", value: "INVITED" },
  { label: "Active", value: "ACTIVE" },
  { label: "Locked", value: "LOCKED" },
  { label: "Suspended", value: "SUSPENDED" },
  { label: "Deactivated", value: "DEACTIVATED" },
];

const userSchema: EntitySchema = {
  entityName: "user",
  idField: "id",
  fields: [
    {
      name: "userType",
      label: "User Type",
      type: "select",
      options: userTypeOptions,
      sortable: true,
      filterable: true,
      filterType: "select",
      filterOptions: userTypeOptions,
      bold: true,
    },
    {
      name: "account",
      label: "Account",
      type: "text",
      sortable: true,
      filterable: true,
      filterType: "text",
      bold: true,
    },
    {
      name: "email",
      label: "Email",
      type: "text",
      sortable: true,
      filterable: true,
      filterType: "text",
      bold: true,
    },
    {
      name: "status",
      label: "Status",
      type: "select",
      options: statusOptions,
      sortable: true,
      filterable: true,
      filterType: "select",
      filterOptions: statusOptions.filter(option => option.value !== "DEACTIVATED"),
      editable: false,
      bold: true,
    },
    {
      name: "invitationEmailStatus",
      label: "Invitation email",
      type: "select",
      visible: false,
      options: [
        { label: "Queued", value: "QUEUED" },
        { label: "Sent", value: "SENT" },
        { label: "Failed", value: "FAILED" },
        { label: "Not sent", value: "NOT_SENT" },
      ],
      sortable: true,
      filterable: true,
      filterType: "select",
      filterOptions: [
        { label: "Queued", value: "QUEUED" },
        { label: "Sent", value: "SENT" },
        { label: "Failed", value: "FAILED" },
        { label: "Not sent", value: "NOT_SENT" },
      ],
    },
    {
      name: "invitationEmailAttempts",
      label: "Invitation attempts",
      type: "number",
      visible: false,
    },
    {
      name: "invitationEmailLastError",
      label: "Invitation email error",
      type: "text",
      visible: false,
    },
    {
      name: "invitationEmailUpdatedAt",
      label: "Invitation email updated",
      type: "date",
      visible: false,
    },
    {
      name: "failedAttempts",
      label: "Failed login attempts",
      type: "number",
      visible: false,
    },
    {
      name: "lockoutUntil",
      label: "Lockout until",
      type: "date",
      visible: false,
    },
    {
      name: "firstName",
      label: "First Name",
      type: "text",
      sortable: true,
      filterable: true,
      filterType: "text",
    },
    {
      name: "lastName",
      label: "Last Name",
      type: "text",
      sortable: true,
      filterable: true,
      filterType: "text",
    },
    {
      name: "phone",
      label: "Phone",
      type: "text",
      sortable: true,
      filterable: true,
      filterType: "text",
      visible: false,
    },
    {
      name: "gender",
      label: "Gender",
      type: "select",
      options: genderOptions,
      filterable: true,
      filterType: "select",
      filterOptions: genderOptions,
      visible: false,
    },
    {
      name: "dateOfBirth",
      label: "Date of Birth",
      type: "date",
      sortable: true,
      visible: false,
    },
    {
      name: "address",
      label: "Address",
      type: "text",
      visible: false,
    },
    {
      name: "departmentIds",
      label: "Departments",
      type: "relation",
      relation: {
        api: departmentApi,
        valueField: "id",
        labelField: "name",
        multiple: true,
        showAllInTable: true,
      },
      filterable: true,
      filterType: "select",
      editable: true,
    },
    {
      name: "levelIds",
      label: "Levels",
      type: "relation",
      relation: {
        api: levelApi,
        valueField: "id",
        labelField: "name",
        multiple: true,
        showAllInTable: true,
      },
      filterable: true,
      filterType: "select",
      editable: true,
    },
    {
      name: "roleIds",
      label: "Role",
      type: "relation",
      relation: {
        api: roleApi,
        valueField: "id",
        labelField: "name",
        multiple: true,
      },
      filterable: true,
      filterType: "select",
      editable: true,
    },
    {
      name: "skillIds",
      label: "Skills",
      type: "relation",
      visible: false,
      relation: {
        api: skillApi,
        valueField: "id",
        labelField: "name",
        multiple: true,
      },
      filterable: true,
      filterType: "select",
      editable: true,
    },
    ...(auditableFieldsSchema as FieldSchema[]).map((field) =>
      field.name === "createdAt" ? { ...field, visible: false }
        : field.name === "isActive" ? { ...field, label: "Access enabled", visible: false, editable: false }
        : field,
    ),
  ],
};

export const entityConfig: EntityConfig = {
  // Users retain their history and dependencies. Disable both row and bulk hard-delete UI.
  permissionOverrides: { canDelete: false },
  rowActionsLayout: "compact",
  formAppearance: "management",
    page: { actionsPlacement: "toolbar","title": "Users", "description": "Manage user accounts, access and invitation status."},
  name: "User",
  path: "/users",
  api: userManagementListApi,
  voiceSearch: true,
  auditUserApi: userApi,
  schema: withUserManagementValidation(userSchema),
  extraHeaderActions: createElement(UserImportAction, { appearance: "toolbar" }),
  extraRowActions: (row) => createElement(UserMoreActions, { user: row }),
  renderDetailExtra: (row, onClose) =>
    createElement(UserDetailExtraContent, { user: row, onClose }),
  actionPages: {
    create: {
      path: "create",
      component: UserCreatePage,
      requiredPermission: "USER_CREATE",
    },
    edit: {
      path: ":id/edit",
      component: UserEditPage,
      requiredPermission: "USER_UPDATE",
    },
  },
};
