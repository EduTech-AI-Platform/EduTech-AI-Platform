import { getEnrollmentErrorMessage } from "../utils/enrollment-error.utils";
// ponytail: rely entirely on AutoCrudPage and ProTable; 0 custom page boilerplate needed
import { createBaseApiService } from "@/shared/api/base-service.api";
import { userApi } from "@/features/usermanagement/api";
import { trainingClassApi } from "../api/training-class.api";
import { enrollmentApi } from "../api/enrollment.api";
import {
  auditableFieldsSchema,
  type EntityConfig,
  type EntitySchema,
  type FieldSchema,
} from "@/shared/types";

const classLookupApi = {
  getPage: async (pagination: any, search?: string, filter?: any) => {
    const res = await trainingClassApi.getPage(pagination, search, filter);
    return {
      ...res,
      content: (res.content || []).map((c: any) => ({
        ...c,
        displayLabel: `${c.code}${c.name ? ` - ${c.name}` : ""}`,
      })),
    };
  },
};

const traineeApi = createBaseApiService({ path: "/trainees" });

const traineeLookupApi = {
  getPage: async (pagination: any, search?: string, filter?: any) => {
    const res = await traineeApi.getPage(pagination, search, filter);
    return {
      ...res,
      content: (res.content || []).map((u: any) => ({
        ...u,
        displayLabel: [u.traineeCode || u.userCode, `${u.firstName || ""} ${u.lastName || ""}`.trim(), u.email]
          .filter(Boolean)
          .join(" - "),
      })),
    };
  },
};

const enrollmentSchema: EntitySchema = {
  entityName: "enrollment",
  idField: "id",
  hideFieldErrorText: true,
  fields: [
    // Read-only columns populated by backend summary response for SCR-05 view
    {
      name: "traineeCode",
      label: "Trainee Code",
      type: "text",
      sortable: true,
      filterable: true,
      filterType: "text",
      bold: true,
      editable: false,
    },
    {
      name: "traineeName",
      label: "Full Name",
      type: "text",
      sortable: true,
      filterable: true,
      filterType: "text",
      bold: true,
      editable: false,
    },
    {
      name: "traineeEmail",
      label: "Email",
      type: "text",
      sortable: false,
      filterable: true,
      filterType: "text",
      editable: false,
    },
    {
      name: "trainingClassCode",
      label: "Class",
      type: "text",
      sortable: true,
      filterable: true,
      filterType: "text",
      editable: false,
    },
    // Form and filter fields for Relations
    {
      name: "trainingClassId",
      label: "Training Class",
      type: "relation",
      relation: {
        api: classLookupApi,
        valueField: "id",
        labelField: "displayLabel",
      },
      visible: false, // Display uses trainingClassCode in table
      editable: true,
      filterable: true,
      filterType: "select",
    },
    {
      name: "traineeId",
      label: "Trainee",
      type: "relation",
      relation: {
        api: traineeLookupApi,
        valueField: "id",
        labelField: "displayLabel",
      },
      visible: false, // Display uses traineeCode and traineeName in table
      editable: true,
      filterable: true,
      filterType: "select",
    },
    {
      name: "status",
      label: "Status",
      type: "select",
      options: [
        { label: "Active", value: "ACTIVE" },
        { label: "Deferred", value: "DEFERRED" },
        { label: "Passed", value: "PASSED" },
        { label: "Dropped Out", value: "DROPPED_OUT" },
        { label: "Failed", value: "FAILED" },
      ],
      filterable: true,
      filterType: "select",
      sortable: true,
      bold: true,
    },
    {
      name: "enrolledDate",
      label: "Enrolled Date",
      type: "date",
      sortable: true,
      filterable: true,
      filterType: "dateRange",
    },
    {
      name: "endedDate",
      label: "Ended Date",
      type: "date",
      sortable: true,
      filterable: true,
      filterType: "dateRange",
      visible: false,
    },
    {
      name: "statusReason",
      label: "Status Reason",
      type: "textarea",
      visible: false,
    },
    ...(auditableFieldsSchema as FieldSchema[]).map((f) => ({
      ...f,
      visible: false,
    })),
  ],
};

export const entityConfig: EntityConfig = {
  name: "Enrollment",
  path: "/enrollments",
  api: enrollmentApi,
  auditUserApi: userApi,
  schema: enrollmentSchema,
  createButtonTitle: "Add Trainee",
  getErrorMessage: getEnrollmentErrorMessage,
  permissionOverrides: {
    canImport: false,
    canExport: false,
  },
};
