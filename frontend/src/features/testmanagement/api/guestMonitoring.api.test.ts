import { afterEach, describe, expect, it, vi } from "vitest";
import { guestAxios } from "@/features/testmanagement/api/guestAxios";
import { guestMonitoringApi } from "@/features/testmanagement/api/guestExam.api";

describe("guestMonitoringApi", () => {
  afterEach(() => vi.restoreAllMocks());

  it("talks to the monitoring endpoints with the guest client, not the signed-in user's client", async () => {
    const post = vi.spyOn(guestAxios, "post").mockResolvedValue({ data: { monitoringId: "m-1" } });
    const get = vi.spyOn(guestAxios, "get").mockResolvedValue({ data: { status: "ACTIVE" } });

    await guestMonitoringApi.startMonitoring("attempt-1", { noticeDisplayedAt: "2026-11-02T09:00:00Z" });
    await guestMonitoringApi.postActivityEvent("m-1", {
      eventKey: "e-1",
      eventType: "TAB_SWITCH",
      occurredAt: "2026-11-02T09:01:00Z",
      dataReliable: true,
      payload: { source: "visibilitychange", actionId: "e-1", visibilityState: "hidden" },
    });
    await guestMonitoringApi.getCandidateStatus("attempt-1");

    expect(post).toHaveBeenCalledWith("/v1/attempts/attempt-1/monitoring/start", {
      noticeDisplayedAt: "2026-11-02T09:00:00Z",
    });
    expect(post.mock.calls[1][0]).toBe("/v1/monitoring/m-1/events");
    expect(get).toHaveBeenCalledWith("/v1/attempts/attempt-1/monitoring/candidate-status");
  });
});
