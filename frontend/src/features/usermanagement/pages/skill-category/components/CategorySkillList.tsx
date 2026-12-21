import { withUserManagementValidation } from "@/features/usermanagement/validation/schema-validation";
import { skillApi, skillCategoryApi } from "@/features/usermanagement/api";
import { ProTable } from "@/shared/components/datatable/ProTable";
import { useProTable } from "@/shared/components/datatable/hook/useProTable";
import { auditableFieldsSchema, type EntitySchema, type FieldSchema } from "@/shared/types";
import { useEffect } from "react";
import { SkillFormModal } from "./SkillFormModal";

interface CategorySkillListProps {
  categoryIdString: string;
}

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
      visible: false,
    },
    ...(auditableFieldsSchema as FieldSchema[]),
  ],
};

const validatedCategorySkillSchema = withUserManagementValidation(categorySkillSchema);

export function CategorySkillList({ categoryIdString }: CategorySkillListProps) {
  const table = useProTable(skillApi, validatedCategorySkillSchema);

  useEffect(() => {
    if (categoryIdString && table.filters.categoryId !== categoryIdString) {
      table.setFilters({ categoryId: categoryIdString });
    }
  }, [categoryIdString, table.filters.categoryId, table.setFilters]);

  return (
    <div className="w-full h-full">
      <ProTable
        formAppearance="management"
        table={table}
        renderFormModal={({ open, onClose, initial, onSubmit }) => (
          <SkillFormModal
            open={open}
            onClose={onClose}
            initial={initial}
            defaultCategoryId={categoryIdString}
            lockCategory={true}
            categories={table.relationOptions?.categoryId ?? []}
            isSubmitting={table.isSubmitting}
            onSubmit={(data) =>
              onSubmit({
                ...data,
                categoryId: data.categoryId || Number(categoryIdString),
              })
            }
          />
        )}
      />
    </div>
  );
}
