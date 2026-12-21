import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import EssayQuestionBankDetailPage from "./EssayQuestionBankDetailPage";
import CodingQuestionBankDetailPage from "./CodingQuestionBankDetailPage";

const api = vi.hoisted(() => ({ getBank: vi.fn(), getPage: vi.fn(), getTags: vi.fn(), count: vi.fn(), createBatch: vi.fn() }));
vi.mock("@/features/testmanagement/api", () => ({ questionBankApi: { getById: api.getBank }, questionApi: { getPage: api.getPage, countByBankIds: api.count, createBatch: api.createBatch }, questionTagApi: { getPage: api.getTags } }));
vi.mock("@/shared/hooks/usePermissions", () => ({ usePermissions: () => ({ activeRole: "TEACHER", hasPermission: () => true }) }));
vi.mock("@/shared/components/layout/MainLayout", () => ({ MainLayout: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/features/testmanagement/components/AiQuestionDialog", () => ({ AiQuestionDialog: ({ bankType, onGenerated }: { bankType: string; onGenerated: (q: unknown[]) => Promise<void> }) => <button onClick={() => void onGenerated([{ type: bankType, content: "Reviewed" }])}>Generate {bankType}</button> }));
afterEach(() => { vi.clearAllMocks(); });

it.each(["ESSAY", "CODING"] as const)("offers AI generation for a draft %s bank and saves reviewed questions", async (type) => {
  api.getBank.mockResolvedValue({ id: "bank", name: "Bank", questionType: type, status: "DRAFT", shared: false });
  api.getPage.mockResolvedValue({ content: [], totalElements: 0 }); api.getTags.mockResolvedValue({ content: [] }); api.count.mockResolvedValue({ bank: 0 }); api.createBatch.mockResolvedValue([]);
  const Page = type === "ESSAY" ? EssayQuestionBankDetailPage : CodingQuestionBankDetailPage;
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/banks/bank"]}><Routes><Route path="/banks/:bankId" element={<Page />} /></Routes></MemoryRouter></QueryClientProvider>);
  fireEvent.click(await screen.findByRole("button", { name: `Generate ${type}` }));
  await waitFor(() => expect(api.createBatch).toHaveBeenCalledWith([{ type, content: "Reviewed", bankId: "bank" }]));
});

it.each(["ESSAY", "CODING"] as const)("does not offer AI generation in a published %s bank", async (type) => {
  api.getBank.mockResolvedValue({ id: "bank", name: "Bank", questionType: type, status: "PUBLISHED", shared: false });
  api.getPage.mockResolvedValue({ content: [], totalElements: 0 }); api.getTags.mockResolvedValue({ content: [] }); api.count.mockResolvedValue({ bank: 0 });
  const Page = type === "ESSAY" ? EssayQuestionBankDetailPage : CodingQuestionBankDetailPage;
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/banks/bank"]}><Routes><Route path="/banks/:bankId" element={<Page />} /></Routes></MemoryRouter></QueryClientProvider>);
  await screen.findByRole("heading", { name: "Bank" });
  expect(screen.queryByRole("button", { name: `Generate ${type}` })).not.toBeInTheDocument();
});
