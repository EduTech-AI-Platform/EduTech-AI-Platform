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
      name: "clientCode",
      label: "Source Service",
      type: "text",
    },
    {
      name: "itemId",
      label: "Order / Item ID",
      type: "text",
    },
    {
      name: "buyerName",
      label: "Buyer",
      type: "text",
      sortable: true,
      visible: false,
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
      label: "Product",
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
      name: "providerLabel",
      label: "Provider",
      type: "text",
      sortable: true,
    },
    {
      name: "provider",
      label: "Provider",
      type: "text",
      visible: false,
      filterable: true,
      filterType: "select",
      filterOptions: [
        { label: "PayOS", value: "PAYOS" },
        { label: "VNPay", value: "VNPAY_SANDBOX" },
        { label: "MoMo", value: "MOMO" },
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
      visible: false,
    },
    {
      name: "paidAt",
      label: "Paid At",
      type: "date",
      sortable: true,
    },
    {
      name: "itemType",
      label: "Item Type",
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
    description: "Track payment orders and their status across services.",
  },
  name: "Payment History",
  path: "/payments",
  api: paymentApi,
  schema: paymentSchema,
  defaultSort: [{ field: "createdAt", direction: "desc" }],
  permissionOverrides: {
    canRead: true,
    canUpdate: false,
    canDelete: false,
    canImport: false,
    canExport: false,
  },
};
