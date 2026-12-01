import React from "react";
import { withUserManagementValidation } from "@/features/usermanagement/validation/schema-validation";
import { auditApi, userApi } from "@/features/usermanagement/api";
import { AuditExpandedRow } from "@/features/usermanagement/components/audit/AuditExpandedRow";
import type { EntityConfig, EntitySchema } from "@/shared/types";

const auditSchema: EntitySchema = {
  entityName: "audit",
  idField: "id",
  fields: [
    {
      name: "createdAt",
      label: "Timestamp",
      type: "date",
      sortable: true,
      filterable: true,
      filterType: "dateRange",
    },
    {
      name: "module",
      label: "Module",
      type: "text",
      sortable: true,
      filterable: true,
      filterType: "select",
      filterOptions: [
        { label: "USER", value: "USER" },
        { label: "ROLE", value: "ROLE" },
        { label: "DEPARTMENT", value: "DEPARTMENT" },
        { label: "AUTH", value: "AUTH" },
        { label: "SESSION", value: "SESSION" },
        { label: "SECURITY", value: "SECURITY" },
        { label: "SYSTEM", value: "SYSTEM" },
      ],
      bold: true,
    },
    {
      name: "actor",
      label: "Actor",
      type: "text",
      sortable: true,
      filterable: true,
    },
    {
      name: "action",
      label: "Action",
      type: "text",
      sortable: true,
      filterable: true,
    },
    {
      name: "object",
      label: "Target Object",
      type: "text",
      sortable: true,
      filterable: true,
    },
    {
      name: "result",
      label: "Result",
      type: "text",
      sortable: true,
      filterable: true,
      filterType: "select",
      filterOptions: [
        { label: "Success", value: "Success" },
        { label: "Failed", value: "Failed" },
      ],
    },
    {
      name: "ipAddress",
      label: "IP Address",
      type: "text",
      sortable: true,
      filterable: true,
      visible: false,
    },
    {
      name: "beforeState",
      label: "Before State",
      type: "textarea",
      visible: false,
    },
    {
      name: "afterState",
      label: "After State",
      type: "textarea",
      visible: false,
    },
    {
      name: "description",
      label: "Details",
      type: "textarea",
      expandable: true,
      visible: false,
      renderExpanded: (_value, row) => React.createElement(AuditExpandedRow, { audit: row }),
    },
  ],
};

export const entityConfig: EntityConfig = {
  formAppearance: "management",
  page: {
    actionsPlacement: "toolbar",
    title: "Audit Log",
    description: "Track, review, and export system audit events by actor, module, action, and target object.",
  },
  name: "Audit Log",
  path: "/audits",
  api: auditApi,
  auditUserApi: userApi,
  schema: withUserManagementValidation(auditSchema),
  permissionOverrides: {
    canCreate: false,
    canUpdate: false,
    canDelete: false,
    canImport: false,
  },
};
