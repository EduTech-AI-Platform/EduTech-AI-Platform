import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CopilotActionDefinition, CopilotExecuteContext } from "@/shared/components/copilot/copilot.types";
import { USER_COPILOT_ACTIONS } from "./user-copilot.actions";

const api = vi.hoisted(() => ({
  userApi: { create: vi.fn(), getAssignableRoles: vi.fn() },
  roleApi: { getPage: vi.fn() },
  skillApi: { create: vi.fn() },
  skillCategoryApi: { create: vi.fn() },
  levelApi: { create: vi.fn() },
  locationApi: { create: vi.fn() },
  departmentApi: { create: vi.fn() },
}));
const getDepartments = vi.hoisted(() => vi.fn());
vi.mock("@/features/usermanagement/api", () => api);
vi.mock("@/shared/auth/api/access.api", () => ({ currentAccessApi: { getDepartments } }));

const globalAccess = { hasGlobalPermission: () => true, isActive: () => true };
const scoped = { hasGlobalPermission: () => false, isActive: () => true };
const forbidden = { id: 9, password: "secret", confirmPassword: "secret", extra: "ignore", roles: [{ id: 1 }] };
const trainee = { userType: "TRAINEE", firstName: "Lan", email: "lan@example.org", dateOfBirth: "2001-05-01" };
const actions: readonly CopilotActionDefinition[] = USER_COPILOT_ACTIONS;
const execute = (id: string, fields: Record<string, unknown>, context: CopilotExecuteContext = globalAccess) =>
  actions.find(action => action.id === id)!.executeCreate!({ ...fields, ...forbidden }, context);

beforeEach(() => {
  vi.resetAllMocks();
  api.roleApi.getPage.mockRejectedValue(new Error("ROLE_READ denied"));
  api.userApi.getAssignableRoles.mockResolvedValue([{ id: 3, name: "Trainee" }, { id: 4, name: "Instructor" }]);
  getDepartments.mockResolvedValue([{ id: 8 }]);
});

describe("Copilot direct create registry", () => {
  it("opts in only the six create actions and targets the manual pages' query keys", () => {
    const keys = Object.fromEntries(actions.filter(action => action.supportsBatch).map(action => {
      expect(action.executeCreate).toBeTypeOf("function");
      return [action.id, action.invalidateQueryKeys];
    }));
    expect(keys).toEqual({
      CREATE_USER: [["user"]],
      CREATE_SKILL: [["skill"], ["relation"], ["user-edit-skill-options"]],
      CREATE_USER_LEVEL: [["user_level"], ["relation"], ["user-create-level-options"], ["user-edit-level-options"]],
      CREATE_SKILL_CATEGORY: [["skill-categories"], ["skill-category"], ["relation", "skill", "categoryId"]],
      CREATE_LOCATION: [["locations-all"], ["relation", "department", "locationId"]],
      CREATE_DEPARTMENT: [["department"], ["relation"], ["user-create-department-tree"], ["user-edit-department-tree"]],
    });
    expect(actions.filter(action => action.executeCreate)).toHaveLength(6);
  });

  it.each([
    ["CREATE_SKILL", api.skillApi, { code: " TS ", name: "TypeScript", categoryId: "12" },
      { code: "TS", name: "TypeScript", categoryId: 12, isActive: false }],
    ["CREATE_SKILL", api.skillApi, { code: "TS", name: "TypeScript", categoryId: 12, isActive: true },
      { code: "TS", name: "TypeScript", categoryId: 12, isActive: false }],
    ["CREATE_USER_LEVEL", api.levelApi, { code: "L1", name: "Junior", type: "Staff" },
      { code: "L1", name: "Junior", type: "Staff", description: "", isActive: false }],
    ["CREATE_USER_LEVEL", api.levelApi, { code: "L2", name: "Senior", type: "Staff", description: " Advanced ", isActive: true },
      { code: "L2", name: "Senior", type: "Staff", description: "Advanced", isActive: true }],
    ["CREATE_SKILL_CATEGORY", api.skillCategoryApi, { name: " Languages ", description: " Core ", isActive: false },
      { name: "Languages", description: "Core", isActive: true }],
    ["CREATE_LOCATION", api.locationApi, { locationCode: " HN ", locationName: "Hanoi", address: " Main ", isActive: false },
      { locationCode: "HN", locationName: "Hanoi", address: "Main", isActive: true }],
    ["CREATE_DEPARTMENT", api.departmentApi, { code: "CS", name: "Computing", locationId: "5" },
      { code: "CS", name: "Computing", description: "", locationId: 5, parentDepartmentId: null, isActive: true }],
  ] as const)("sends only the manual %s payload", async (id, service, fields, expected) => {
    await execute(id, fields);
    expect(service.create.mock.calls).toStrictEqual([[expected]]);
  });

  it.each([
    ["CREATE_USER", api.userApi, { ...trainee, dateOfBirth: "" }, /date of birth/i],
    ["CREATE_SKILL", api.skillApi, { code: "TS", name: "TypeScript" }, /category/i],
    ["CREATE_USER_LEVEL", api.levelApi, { code: "L1", name: "Junior" }, /type/i],
    ["CREATE_SKILL_CATEGORY", api.skillCategoryApi, { name: " " }, /name/i],
    ["CREATE_LOCATION", api.locationApi, { locationCode: "HN" }, /location name/i],
    ["CREATE_DEPARTMENT", api.departmentApi, { code: "CS", name: "Computing", locationId: true }, /location/i],
  ] as const)("rejects incomplete %s before mutation", async (id, service, fields, error) => {
    await expect(execute(id, fields)).rejects.toThrow(error);
    expect(service.create).not.toHaveBeenCalled();
  });

  it("requires an explicitly scoped parent for department creation", async () => {
    const department = { code: "CS", name: "Computing", locationId: 5, isActive: false };
    await expect(execute("CREATE_DEPARTMENT", department, scoped)).rejects.toThrow(/parent department/i);
    await expect(execute("CREATE_DEPARTMENT", { ...department, parentDepartmentId: 7 }, scoped)).rejects.toThrow(/parent department/i);
    await execute("CREATE_DEPARTMENT", { ...department, parentDepartmentId: "8" }, scoped);
    expect(getDepartments).toHaveBeenCalledWith("DEPARTMENT_CREATE");
    expect(api.departmentApi.create.mock.calls).toStrictEqual([[{ ...department, description: "", parentDepartmentId: 8 }]]);
  });
});

describe("Copilot user creation", () => {
  it("matches the global role without ROLE_READ and sends only trainee fields", async () => {
    await execute("CREATE_USER", {
      ...trainee, firstName: " Lan ", account: " lan ", lastName: " Tran ", nationalId: "123456789",
      levelIds: ["2"], university: " U ", major: "CS", gpa: "3.2", enrollmentDate: "2022-07-01",
      graduationDate: "2026-05-02", personalEmail: "alt@example.org", gitlabUsername: "lan",
      experienceYears: "12", bio: "ignore", status: "ACTIVE", classIds: [98],
    }, { ...globalAccess, hasGlobalPermission: code => code === "USER_CREATE" || code === "USER_ASSIGN_ROLE" });
    expect(api.roleApi.getPage).not.toHaveBeenCalled();
    expect(api.userApi.getAssignableRoles).toHaveBeenCalledOnce();
    expect(getDepartments).not.toHaveBeenCalled();
    expect(api.userApi.create.mock.calls).toStrictEqual([[{
      ...trainee, account: "lan", lastName: "Tran", nationalId: "123456789", roleIds: [3], levelIds: [2],
      departmentIds: [], university: "U", major: "CS", gpa: 3.2, academicStatus: "STUDYING",
      enrollmentDate: "2022-07-01", graduationDate: "2026-05-02", personalEmail: "alt@example.org",
      gitlabUsername: "lan", classIds: undefined,
    }]]);
  });

  it("uses the sole USER_CREATE department and assignable instructor role, never the global role list", async () => {
    await execute("CREATE_USER", {
      ...trainee, userType: "INSTRUCTOR", account: " ", specialization: "AI", degree: "MSc",
      experienceYears: "0", contractType: "Full-time", bio: " Bio ", gpa: 4,
    }, scoped);
    expect(api.roleApi.getPage).not.toHaveBeenCalled();
    expect(api.userApi.getAssignableRoles).toHaveBeenCalledOnce();
    expect(getDepartments).toHaveBeenCalledWith("USER_CREATE");
    expect(api.userApi.create.mock.calls).toStrictEqual([[{
      ...trainee, userType: "INSTRUCTOR", lastName: "", nationalId: undefined, specialization: "AI",
      degree: "MSc", experienceYears: 0, contractType: "Full-time", bio: "Bio",
      roleIds: [4], departmentIds: [8], levelIds: [],
    }]]);
  });

  it("accepts explicit assignable roles for staff and checks every requested department", async () => {
    getDepartments.mockResolvedValue([{ id: 8 }, { id: 9 }]);
    await execute("CREATE_USER", { ...trainee, userType: "STAFF", roleIds: ["4", 3], departmentIds: ["9"], gpa: 4 }, scoped);
    expect(api.userApi.create.mock.calls).toStrictEqual([[{
      ...trainee, userType: "STAFF", lastName: "", nationalId: undefined, roleIds: [4, 3], departmentIds: [9], levelIds: [],
    }]]);
  });

  it("waits for role authorization and preserves the reviewed selection during that lookup", async () => {
    let resolveRoles!: (roles: { id: number; name: string }[]) => void;
    api.userApi.getAssignableRoles.mockReturnValueOnce(new Promise(resolve => { resolveRoles = resolve; }));
    const reviewed = { ...trainee, roleIds: [3], departmentIds: [8] };
    const pending = execute("CREATE_USER", reviewed, scoped);
    reviewed.roleIds[0] = 1;
    reviewed.departmentIds[0] = 9;
    expect(api.userApi.create).not.toHaveBeenCalled();
    resolveRoles([{ id: 3, name: "Trainee" }]);
    await pending;
    expect(api.userApi.create).toHaveBeenCalledWith(expect.objectContaining({ roleIds: [3], departmentIds: [8] }));
  });

  it.each([
    [{ roleIds: [3, 1] }, /role/i],
    [{ roleIds: [true] }, /role/i],
    [{ roleIds: [] }, /role/i],
    [{ departmentIds: [8, 9] }, /department/i],
    [{ departmentIds: [] }, /department/i],
    [{ userType: "STAFF" }, /role/i],
    [{ userType: "ADMIN" }, /user type/i],
    [{ gpa: "bad" }, /gpa/i],
  ] as const)("rejects unsafe scoped selections %o", async (fields, error) => {
    await expect(execute("CREATE_USER", { ...trainee, ...fields }, scoped)).rejects.toThrow(error);
    expect(api.userApi.create).not.toHaveBeenCalled();
  });

  it("never substitutes an unrelated or unavailable role", async () => {
    api.userApi.getAssignableRoles.mockResolvedValue([{ id: 1, name: "Admin" }]);
    await expect(execute("CREATE_USER", trainee)).rejects.toThrow(/role/i);
    await expect(execute("CREATE_USER", { ...trainee, roleIds: [99] })).rejects.toThrow(/role/i);
    expect(api.userApi.getAssignableRoles).toHaveBeenCalledTimes(2);
    expect(api.userApi.create).not.toHaveBeenCalled();
  });

  it("requires global USER_ASSIGN_ROLE before looking up even a matching active role", async () => {
    api.userApi.getAssignableRoles.mockResolvedValue([{ id: 3, name: "Trainee" }]);
    api.roleApi.getPage.mockResolvedValue({ content: [{ id: 3, name: "Trainee", isActive: true }] });
    await expect(execute("CREATE_USER", trainee, { ...globalAccess, hasGlobalPermission: code => code === "USER_CREATE" }))
      .rejects.toThrow(/permission to assign roles/i);
    expect(api.roleApi.getPage).not.toHaveBeenCalled();
    expect(api.userApi.getAssignableRoles).not.toHaveBeenCalled();
    expect(getDepartments).not.toHaveBeenCalled();
    expect(api.userApi.create).not.toHaveBeenCalled();
  });

  it("fails safely if scope or roles cannot be resolved", async () => {
    api.userApi.getAssignableRoles.mockRejectedValueOnce(new Error("sensitive detail"));
    await expect(execute("CREATE_USER", trainee, scoped)).rejects.toThrow(/^Could not load assignable roles\.$/);
    getDepartments.mockRejectedValueOnce(new Error("sensitive detail"));
    await expect(execute("CREATE_USER", trainee, scoped)).rejects.toThrow(/^Could not load assigned departments\.$/);
    getDepartments.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 1 }, { id: 2 }]);
    await expect(execute("CREATE_USER", trainee, scoped)).rejects.toThrow(/department/i);
    await expect(execute("CREATE_USER", trainee, scoped)).rejects.toThrow(/department/i);
    expect(api.userApi.create).not.toHaveBeenCalled();
  });
});
