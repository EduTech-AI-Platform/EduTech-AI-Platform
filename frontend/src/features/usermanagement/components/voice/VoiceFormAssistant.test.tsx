import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import { userApi } from "@/features/usermanagement/api/user.api";
import { VoiceFormAssistant } from "./VoiceFormAssistant";

vi.mock("@/features/usermanagement/api/user.api", () => ({
  userApi: { extractVoiceSummary: vi.fn() },
}));

class MockSpeechRecognition {
  static instances: MockSpeechRecognition[] = [];
  lang = "";
  continuous = false;
  interimResults = false;
  maxAlternatives = 0;
  onresult: ((event: { resultIndex: number; results: Array<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();
  constructor() { MockSpeechRecognition.instances.push(this); }
}

function emitSpeech(transcript: string, isFinal: boolean) {
  act(() => MockSpeechRecognition.instances.at(-1)?.onresult?.({
    resultIndex: 0,
    results: [{ isFinal, 0: { transcript } }],
  }));
}

function installBrowserMocks() {
  MockSpeechRecognition.instances = [];
  Object.defineProperty(window, "SpeechRecognition", { configurable: true, value: MockSpeechRecognition });
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn().mockImplementation((media: string) => ({
      matches: false,
      media,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 1024 });
}

function renderAssistant(props: Partial<ComponentProps<typeof VoiceFormAssistant>> = {}) {
  const onApply = vi.fn();
  const onActiveFieldChange = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <VoiceFormAssistant
      open
      onOpenChange={onOpenChange}
      mode="edit"
      userType="INSTRUCTOR"
      canEditSubtypeProfile
      currentValues={{}}
      onActiveFieldChange={onActiveFieldChange}
      onApply={onApply}
      {...props}
    />,
  );
  return { onApply, onActiveFieldChange, onOpenChange };
}

afterEach(() => {
  Reflect.deleteProperty(window, "SpeechRecognition");
  Reflect.deleteProperty(window, "webkitSpeechRecognition");
  Reflect.deleteProperty(window, "matchMedia");
});

describe("VoiceFormAssistant", () => {
  it("requires an Edit user to select fields before starting the guided session", () => {
    installBrowserMocks();
    renderAssistant();
    const start = screen.getByRole("button", { name: /start voice session/i });
    expect(start).toBeDisabled();

    fireEvent.click(screen.getByRole("checkbox", { name: "Address" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Biography" }));
    expect(start).toBeEnabled();
    fireEvent.click(start);
    expect(screen.getByText(/Step 1\/2 · Address/)).toBeInTheDocument();
  });

  it("shows interim speech, permits draft editing, and guides to the next field", () => {
    installBrowserMocks();
    const { onActiveFieldChange } = renderAssistant({ mode: "create" });
    fireEvent.click(screen.getByRole("button", { name: /start voice session/i }));
    expect(screen.getByText(/Step 1\/6 · First name/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /start dictation/i }));
    emitSpeech("Nguyễn", false);
    expect(screen.getByText(/Nguyễn/)).toBeInTheDocument();
    emitSpeech("Nguyễn", true);
    const draft = screen.getByRole("textbox", { name: /first name/i });
    expect(draft).toHaveValue("Nguyễn");
    fireEvent.change(draft, { target: { value: "Nguyễn An" } });
    fireEvent.click(screen.getByRole("button", { name: /confirm & next/i }));

    expect(screen.getByText(/Step 2\/6 · Last name/)).toBeInTheDocument();
    expect(onActiveFieldChange).toHaveBeenLastCalledWith("lastName");
  });

  it("offers Append and Replace when a selected long-text field has existing content", () => {
    installBrowserMocks();
    renderAssistant({ currentValues: { bio: "Existing biography" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Biography" }));
    fireEvent.click(screen.getByRole("button", { name: /start voice session/i }));
    expect(screen.getByText("Existing biography")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Append" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Replace" })).toHaveAttribute("aria-pressed", "false");
  });

  it("reviews staged changes and only applies them when requested", () => {
    installBrowserMocks();
    const { onApply } = renderAssistant({ mode: "create", userType: "STAFF" });
    fireEvent.click(screen.getByRole("button", { name: /start voice session/i }));
    fireEvent.change(screen.getByRole("textbox", { name: /first name/i }), { target: { value: "An" } });
    fireEvent.click(screen.getByRole("button", { name: /confirm & next/i }));
    fireEvent.change(screen.getByRole("textbox", { name: /last name/i }), { target: { value: "Nguyen" } });
    fireEvent.click(screen.getByRole("button", { name: /review changes/i }));

    const review = screen.getByRole("region", { name: /voice input assistant/i });
    expect(within(review).getByText("An")).toBeInTheDocument();
    expect(within(review).getByText("Nguyen")).toBeInTheDocument();
    expect(onApply).not.toHaveBeenCalled();
    fireEvent.click(within(review).getByRole("button", { name: /apply to form/i }));
    expect(onApply).toHaveBeenCalledExactlyOnceWith({ firstName: "An", lastName: "Nguyen" });
  });

  it("stops speech recognition as soon as the final step enters review", () => {
    installBrowserMocks();
    renderAssistant({ mode: "edit", userType: "STAFF" });
    fireEvent.click(screen.getByRole("checkbox", { name: "Address" }));
    fireEvent.click(screen.getByRole("button", { name: /start voice session/i }));
    fireEvent.click(screen.getByRole("button", { name: /start dictation/i }));
    const recognition = MockSpeechRecognition.instances.at(-1);
    fireEvent.change(screen.getByRole("textbox", { name: "Address" }), { target: { value: "Hanoi" } });
    fireEvent.click(screen.getByRole("button", { name: /review changes/i }));
    expect(screen.getByText("Review your changes")).toBeInTheDocument();
    expect(recognition?.stop).toHaveBeenCalledOnce();
  });

  it("stops speech recognition when a spoken command enters review", () => {
    installBrowserMocks();
    renderAssistant({ mode: "edit", userType: "STAFF" });
    fireEvent.click(screen.getByRole("checkbox", { name: "Address" }));
    fireEvent.click(screen.getByRole("button", { name: /start voice session/i }));
    fireEvent.click(screen.getByRole("checkbox", { name: /enable voice commands/i }));
    fireEvent.click(screen.getByRole("button", { name: /start dictation/i }));
    const recognition = MockSpeechRecognition.instances.at(-1);
    emitSpeech("kết thúc", true);
    expect(screen.getByText("Review your changes")).toBeInTheDocument();
    expect(recognition?.stop).toHaveBeenCalledOnce();
  });

  it("does not render a main landmark inside the assistant region", () => {
    installBrowserMocks();
    renderAssistant();
    const region = screen.getByRole("region", { name: /voice input assistant/i });
    expect(region.querySelector("main")).toBeNull();
  });

  it("sends the complete summary for extraction and shows grounded proposals in the shared review", async () => {
    installBrowserMocks();
    vi.mocked(userApi.extractVoiceSummary).mockResolvedValue({ suggestions: [
      { field: "address", value: "District 1, HCMC", evidence: "address is District 1, HCMC" },
    ] });
    const { onApply } = renderAssistant({ mode: "edit", userType: "STAFF" });
    fireEvent.click(screen.getByRole("tab", { name: "Dictate a summary" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Summary transcript" }), {
      target: { value: "The address is District 1, HCMC." },
    });
    fireEvent.click(screen.getByRole("button", { name: /extract fields & review/i }));

    await waitFor(() => expect(screen.getByText("Review your changes")).toBeInTheDocument());
    expect(userApi.extractVoiceSummary).toHaveBeenCalledWith(expect.objectContaining({
      transcript: "The address is District 1, HCMC.",
      mode: "edit",
      userType: "STAFF",
      allowedFields: expect.arrayContaining(["address"]),
    }));
    expect(screen.getByText("address is District 1, HCMC")).toBeInTheDocument();
    expect(screen.getByText("District 1, HCMC")).toBeInTheDocument();
    expect(onApply).not.toHaveBeenCalled();
  });

  it("shows a safe fallback when summary extraction fails with a non-API error", async () => {
    installBrowserMocks();
    vi.mocked(userApi.extractVoiceSummary).mockRejectedValue(new Error("internal provider details"));
    renderAssistant({ mode: "edit", userType: "STAFF" });
    fireEvent.click(screen.getByRole("tab", { name: "Dictate a summary" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Summary transcript" }), {
      target: { value: "My address is 12 Example Street." },
    });
    fireEvent.click(screen.getByRole("button", { name: /extract fields & review/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not extract fields from this summary.");
    expect(screen.queryByText("internal provider details")).not.toBeInTheDocument();
  });

  it("stops recognition when the panel closes", () => {
    installBrowserMocks();
    const { onOpenChange } = renderAssistant({ mode: "create", userType: "STAFF" });
    fireEvent.click(screen.getByRole("button", { name: /start voice session/i }));
    fireEvent.click(screen.getByRole("button", { name: /start dictation/i }));
    const recognition = MockSpeechRecognition.instances.at(-1);
    fireEvent.click(screen.getByRole("button", { name: /stop & close/i }));
    expect(recognition?.stop).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
