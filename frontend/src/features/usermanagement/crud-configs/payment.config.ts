import type { EntityConfig, EntitySchema } from "@/shared/types";
import { paymentApi } from "../api/payment.api";

export const paymentSchema: EntitySchema = {
  entityName: "payment",
  permissionResource: "PAYMENT",
  idField: "id",
  fields: [
    {
      name: "orderCode",
      label: "Order Code",
      type: "text",
      sortable: true,
      bold: true,
    },
    {
      name: "buyerName",
      label: "Buyer",
      type: "text",
      sortable: true,
    },
    {
      name: "buyerEmail",
      label: "Buyer Email",
      type: "text",
      sortable: true,
      visible: false,
    },
    {
      name: "productName",
      label: "Course / Product",
      type: "text",
      sortable: true,
    },
    {
      name: "amount",
      label: "Amount (VND)",
      type: "number",
      sortable: true,
    },
    {
      name: "provider",
      label: "Provider",
      type: "text",
      sortable: true,
      filterable: true,
      filterType: "select",
      filterOptions: [
        { label: "PayOS (MB Bank)", value: "PAYOS" },
        { label: "VNPay Sandbox", value: "VNPAY_SANDBOX" },
      ],
    },
    {
      name: "status",
      label: "Status",
      type: "text",
      sortable: true,
      filterable: true,
      filterType: "select",
      filterOptions: [
        { label: "Paid", value: "PAID" },
        { label: "Pending", value: "PENDING" },
        { label: "Cancelled", value: "CANCELLED" },
        { label: "Expired", value: "EXPIRED" },
        { label: "Failed", value: "FAILED" },
      ],
    },
    {
      name: "createdAt",
      label: "Created At",
      type: "date",
      sortable: true,
    },
    {
      name: "expiredAt",
      label: "Expired At",
      type: "date",
      sortable: true,
    },
    {
      name: "paidAt",
      label: "Paid At",
      type: "date",
      sortable: true,
      visible: false,
    },
    {
      name: "description",
      label: "Description",
      type: "text",
      visible: false,
    },
    {
      name: "userId",
      label: "User ID",
      type: "number",
      visible: false,
    },
    {
      name: "courseId",
      label: "Course ID",
      type: "number",
      visible: false,
    },
    {
      name: "fallbackReason",
      label: "Fallback Reason",
      type: "text",
      visible: false,
    },
    {
      name: "cancellationReason",
      label: "Cancellation Reason",
      type: "text",
      visible: false,
    },
  ],
};

export const entityConfig: EntityConfig = {
  formAppearance: "management",
  page: {
    actionsPlacement: "toolbar",
    title: "Payment History",
    description:
      "Track course payment transactions, statuses, and PayOS / VNPay Sandbox fallback records.",
  },
  name: "Payment History",
  path: "/payments",
  api: paymentApi,
  schema: paymentSchema,
  defaultSort: [{ field: "createdAt", direction: "desc" }],
  permissionOverrides: {
    canRead: true,
    canCreate: false,
    canUpdate: false,
    canDelete: false,
    canImport: false,
    canExport: false,
  },
};
