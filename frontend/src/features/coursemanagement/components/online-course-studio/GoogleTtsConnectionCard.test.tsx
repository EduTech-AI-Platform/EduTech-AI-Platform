import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { GoogleTtsConnectionCard } from "./GoogleTtsConnectionCard";

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/shared/api/axios", () => ({ default: { get, post } }));

beforeEach(() => {
  vi.clearAllMocks();
});

it("plays the server sample and refreshes the last test status", async () => {
  get.mockResolvedValueOnce({ data: { state: "NOT_TESTED", checkedAt: null } });
  get.mockResolvedValueOnce({ data: { state: "CONNECTED", checkedAt: "2026-12-14T03:00:00Z" } });
  const sample = new Blob(["sample"], { type: "audio/wav" });
  post.mockResolvedValueOnce({ data: sample });
  const createObjectURL = vi.fn(() => "blob:tts-sample");
  const revokeObjectURL = vi.fn();
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL = createObjectURL;
    static revokeObjectURL = revokeObjectURL;
  });
  try {
    const { unmount } = render(
      <QueryClientProvider client={new QueryClient()}>
        <GoogleTtsConnectionCard />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Not tested")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Test Vietnamese voice" }));
    expect(await screen.findByText("Last test passed")).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith("/v1/lesson-media/admin/tts/test", undefined, { responseType: "blob" });
    expect(screen.getByLabelText("Vietnamese WaveNet sample")).toHaveAttribute("src", "blob:tts-sample");
    expect(createObjectURL).toHaveBeenCalledWith(sample);
    unmount();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:tts-sample");
  } finally {
    vi.unstubAllGlobals();
  }
});

it("uploads the selected JSON to the administrator endpoint for activation", async () => {
  get.mockResolvedValueOnce({ data: {
    state: "NOT_TESTED", checkedAt: null, uploadEnabled: true, activeCredential: null,
  } });
  get.mockResolvedValueOnce({ data: {
    state: "CONNECTED", checkedAt: "2026-12-14T03:00:00Z", uploadEnabled: true,
    activeCredential: { maskedAccount: "fi•••@example", activatedAt: "2026-12-14T03:00:00Z" },
  } });
  post.mockResolvedValueOnce({ data: { maskedAccount: "fi•••@example" } });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <GoogleTtsConnectionCard />
    </QueryClientProvider>,
  );

  const file = new File(["{}"], "fixture.json", { type: "application/json" });
  fireEvent.change(await screen.findByLabelText("Google service account JSON"), { target: { files: [file] } });
  fireEvent.click(screen.getByRole("button", { name: "Test & activate credential" }));
  expect(await screen.findByText("Google TTS credential activated.")).toBeInTheDocument();
  expect(post).toHaveBeenCalledWith("/v1/lesson-media/admin/tts/credential", file, {
    headers: { "Content-Type": "application/json" },
  });
  expect(await screen.findByText("fi•••@example")).toBeInTheDocument();
});

it("still shows the upload form when status request fails", async () => {
  get.mockRejectedValueOnce({ response: { status: 409 } });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <GoogleTtsConnectionCard />
    </QueryClientProvider>,
  );

  expect(await screen.findByText("Status unavailable")).toBeInTheDocument();
  expect(screen.getByLabelText("Google service account JSON")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Test & activate credential" })).toBeInTheDocument();
});

it("shows the upload form with a warning when server-side storage is disabled", async () => {
  get.mockResolvedValueOnce({ data: {
    state: "NOT_TESTED", checkedAt: null, uploadEnabled: false, activeCredential: null,
  } });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <GoogleTtsConnectionCard />
    </QueryClientProvider>,
  );

  expect(await screen.findByText(/Server-side Google TTS credential storage is not configured yet/)).toBeInTheDocument();
  expect(screen.getByLabelText("Google service account JSON")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Test & activate credential" })).toBeInTheDocument();
});
