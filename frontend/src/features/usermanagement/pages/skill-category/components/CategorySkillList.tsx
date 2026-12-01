import { withUserManagementValidation } from "@/features/usermanagement/validation/schema-validation";
import { skillApi, skillCategoryApi } from "@/features/usermanagement/api";
import { ProTable } from "@/shared/components/datatable/ProTable";
import { useProTable } from "@/shared/components/datatable/hook/useProTable"; // Import đúng hook useProTable bà vừa gửi
 // Import đúng hook useProTable bà vừa gửi
import { FormModal } from "@/shared/components/datatable/modal/form/FormModal";
import { auditableFieldsSchema, type EntitySchema, type FieldSchema, } from "@/shared/types";
import { SkillFormModal } from "./SkillFormModal";

interface CategorySkillListProps {
  categoryIdString: string;
}

// 1. Khai báo Schema dành riêng cho bảng Skill trong trang Category Detail
const categorySkillSchema: EntitySchema = {
  entityName: "skill",
  idField: "id",
  fields: [
    {
      name: "code",
      label: "Code",
      type: "text",
      sortable: true,
      bold: true,
    },
    {
      name: "name",
      label: "Skill Name",
      type: "text",
      sortable: true,
    },
    {
      name: "categoryId",
      label: "Category",
      type: "relation",
      relation: {
        api: skillCategoryApi,
        valueField: "id",
        labelField: "name",
      },
      sortable: true,
      filterable: true,
      visible: false, 
    },
    ...(auditableFieldsSchema as FieldSchema[]),
  ],
};

const validatedCategorySkillSchema = withUserManagementValidation(categorySkillSchema);

export function CategorySkillList({ categoryIdString }: CategorySkillListProps) {
  const table = useProTable(skillApi, validatedCategorySkillSchema);

  if (table.filters.categoryId !== categoryIdString) {
    table.setFilters({ categoryId: categoryIdString });
  }

  return (
    <div className="w-full h-full">
      <ProTable
        formAppearance="management"
        table={table}
        renderFormModal={({ open, onClose, schema, initial, onSubmit }) =>
          initial ? (
            <FormModal
              appearance="management"
              open={open}
              onClose={onClose}
              schema={schema}
              initial={initial}
              title="Edit"
              isSubmitting={table.isSubmitting}
              relationOptions={table.relationOptions}
              fieldErrors={table.fieldErrors}
              onSubmit={onSubmit}
            />
          ) : (
            <SkillFormModal
              open={open}
              onClose={onClose}
              isSubmitting={table.isSubmitting}
              onSubmit={(data) =>
                onSubmit({ ...data, categoryId: Number(categoryIdString) })
              }
            />
          )
        }
      />
    </div>
  );
}