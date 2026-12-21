import { describe, expect, it } from "vitest";
import type { DepartmentTreeDTO } from "@/features/usermanagement/types";
import { flattenDepartmentTree } from "@/features/testmanagement/utils/departmentOptions.utils";

const department = (
  id: number,
  name: string,
  children: DepartmentTreeDTO[] = [],
  code = `D${id}`,
): DepartmentTreeDTO => ({ id, code, name, parentId: null, children });

describe("flattenDepartmentTree", () => {
  it("returns nothing for an empty tree", () => {
    expect(flattenDepartmentTree([])).toEqual([]);
  });

  it("lists every department depth first with the path of its parents as label", () => {
    const tree = [
      department(1, "FPT Training", [
        department(12, "Engineering", [department(121, "Backend")]),
      ]),
      department(2, "Training"),
    ];

    expect(flattenDepartmentTree(tree)).toEqual([
      { id: 1, label: "FPT Training" },
      { id: 12, label: "FPT Training / Engineering" },
      { id: 121, label: "FPT Training / Engineering / Backend" },
      { id: 2, label: "Training" },
    ]);
  });

  it("tells apart two departments that share a name under different parents", () => {
    const tree = [
      department(1, "North", [department(11, "Support")]),
      department(2, "South", [department(21, "Support")]),
    ];

    const labels = flattenDepartmentTree(tree).map((option) => option.label);

    expect(labels).toContain("North / Support");
    expect(labels).toContain("South / Support");
  });

  it("falls back to the code and then to a numbered label when the name is empty", () => {
    const tree = [department(7, "", [], "OPS"), department(8, "", [], "")];

    expect(flattenDepartmentTree(tree)).toEqual([
      { id: 7, label: "OPS" },
      { id: 8, label: "Department 8" },
    ]);
  });

  it("copes with a node whose children are missing", () => {
    const withoutChildren = {
      id: 3,
      code: "QA",
      name: "Quality Assurance",
    } as unknown as DepartmentTreeDTO;

    expect(flattenDepartmentTree([withoutChildren])).toEqual([
      { id: 3, label: "Quality Assurance" },
    ]);
  });

  it("keeps identifiers numeric", () => {
    const stringIdentifier = {
      ...department(5, "Operations"),
      id: "5",
    } as unknown as DepartmentTreeDTO;

    expect(flattenDepartmentTree([stringIdentifier])[0].id).toBe(5);
  });
});
