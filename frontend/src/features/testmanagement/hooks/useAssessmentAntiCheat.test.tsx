import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { monitoringConfigApi } from "@/features/testmanagement/api/monitoring-config.api";
import {
  antiCheatSettingsPath,
  useAssessmentAntiCheat,
} from "@/features/testmanagement/hooks/useAssessmentAntiCheat";

vi.mock("@/features/testmanagement/api/monitoring-config.api", () => ({
  monitoringConfigApi: { getAll: vi.fn() },
}));

const ASSESSMENT_ID = "c19c4419-0da8-4105-af10-3543a84ce0da";
const CONFIG_ID = "5f1d6a52-8c7e-4a62-9d1f-0c4a3a1d9b10";

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("antiCheatSettingsPath", () => {
  it("opens the editor of an existing configuration", () => {
    expect(antiCheatSettingsPath(ASSESSMENT_ID, CONFIG_ID)).toBe("/monitoring-configs/" + CONFIG_ID + "/edit");
  });

  it("opens the creation page with the assessment preselected when there is no configuration", () => {
    expect(antiCheatSettingsPath(ASSESSMENT_ID, null)).toBe("/monitoring-configs/create?assessmentId=" + ASSESSMENT_ID);
  });
});

describe("useAssessmentAntiCheat", () => {
  afterEach(() => vi.clearAllMocks());

  it("points to the editor when the assessment already has a configuration", async () => {
    vi.mocked(monitoringConfigApi.getAll).mockResolvedValue({
      content: [{ id: CONFIG_ID, assessmentId: ASSESSMENT_ID.toUpperCase() }],
    } as never);

    const { result } = renderHook(() => useAssessmentAntiCheat(ASSESSMENT_ID, true), { wrapper });

    await waitFor(() => expect(result.current.isConfigured).toBe(true));
    expect(result.current.settingsPath).toBe("/monitoring-configs/" + CONFIG_ID + "/edit");
  });

  it("points to the creation page when no configuration belongs to the assessment", async () => {
    vi.mocked(monitoringConfigApi.getAll).mockResolvedValue({ content: [] } as never);

    const { result } = renderHook(() => useAssessmentAntiCheat(ASSESSMENT_ID, true), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isConfigured).toBe(false);
    expect(result.current.settingsPath).toBe("/monitoring-configs/create?assessmentId=" + ASSESSMENT_ID);
  });

  it("asks nothing while it is disabled", () => {
    renderHook(() => useAssessmentAntiCheat(ASSESSMENT_ID, false), { wrapper });

    expect(monitoringConfigApi.getAll).not.toHaveBeenCalled();
  });
});
