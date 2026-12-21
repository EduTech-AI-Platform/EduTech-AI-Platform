import type { ReactNode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { useProTable } from "./useProTable";
vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({ hasPermission: () => true }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const fields = [{ name: "code", label: "Code", type: "text" as const, validation: { required: true, maxLength: 5 } }];
function setup(optIn = true) {
 const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
 const api = { getPage: vi.fn().mockResolvedValue({ content: [{ id: 1, code: "JAVA" }], totalElements: 1, totalPages: 1 }), create: vi.fn().mockResolvedValue({ id: 2, code: "JS" }), update: vi.fn().mockResolvedValue({ id: 1, code: "JS" }) };
 const schema = { entityName: "skill", idField: "id", fields: optIn ? fields : fields.map(field => ({ name: field.name, label: field.label, type: field.type })) };
 const result = renderHook(() => useProTable(api, schema), { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
 return { ...result, api };
}
describe("Opt-in table mutation guards", () => {
 it("blocks invalid create/update API calls even outside the form UI", async () => {
  const { result, api } = setup();
  act(() => { result.current.create({ code: " " }); result.current.update({ id: 1, data: { code: "123456" } }); });
  expect(api.create).not.toHaveBeenCalled(); expect(api.update).not.toHaveBeenCalled();
  expect(result.current.fieldErrors.code).toBeDefined();
  act(() => result.current.create({ code: "JS" }));
  await waitFor(() => expect(api.create).toHaveBeenCalledWith({ code: "JS" }));
 });
 it("blocks invalid inline updates before optimistic changes and PUT", async () => {
  const { result, api } = setup();
  await waitFor(() => expect(result.current.data).toHaveLength(1));
  act(() => result.current.patchField(1, "code", " "));
  expect(api.update).not.toHaveBeenCalled();
  expect(result.current.data[0].code).toBe("JAVA");
 });
 it("preserves unconfigured module mutation behavior", async () => {
  const { result, api } = setup(false);
  act(() => result.current.create({ code: "" }));
  await waitFor(() => expect(api.create).toHaveBeenCalledWith({ code: "" }));
 });
});
