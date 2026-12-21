import { describe, expect, it, vi } from "vitest";
import { COPILOT_ACTIONS, defineCopilotActions, getAllowedCopilotActions } from "./copilot-actions";
import { copilotApi } from "./copilot.api";

const post = vi.hoisted(() => vi.fn());
vi.mock("@/shared/api/axios", () => ({ default: { post } }));

describe("Copilot actions", () => {
  it("filters actions strictly by RBAC permissions", () => {
    expect(getAllowedCopilotActions((code) => code === "SKILL_CREATE").map(({ id }) => id))
      .toEqual(["CREATE_SKILL"]);
    expect(getAllowedCopilotActions((code) => code === "USER_READ").map(({ id }) => id))
      .toEqual(["SEARCH_USERS", "NAVIGATE"]);
    expect(getAllowedCopilotActions(() => false)).toEqual([]);
  });

  it("maps every action to a valid internal route and human label", () => {
    expect(COPILOT_ACTIONS.map(({ id, targetRoute, label }) => [id, targetRoute, label])).toEqual([
      ["CREATE_USER", "/users/create", "Create User"],
      ["CREATE_SKILL", "/skills", "Create Skill"],
      ["CREATE_USER_LEVEL", "/user-levels", "Create User Level"],
      ["CREATE_SKILL_CATEGORY", "/skill-categories/create", "Create Skill Category"],
      ["CREATE_LOCATION", "/location-department", "Create Location"],
      ["CREATE_DEPARTMENT", "/location-department", "Create Department"],
      ["SEARCH_USERS", "/users", "Search Users"],
      ["NAVIGATE", "/dashboard", "Go to Page"],
    ]);
  });

  it("includes location and department actions only with their own permissions", () => {
    expect(getAllowedCopilotActions((code) => code === "LOCATION_CREATE").map(({ id }) => id))
      .toContain("CREATE_LOCATION");
    expect(getAllowedCopilotActions((code) => code === "LOCATION_CREATE").map(({ id }) => id))
      .not.toContain("CREATE_DEPARTMENT");
    expect(getAllowedCopilotActions((code) => code === "DEPARTMENT_CREATE").map(({ id }) => id))
      .toContain("CREATE_DEPARTMENT");
    expect(getAllowedCopilotActions((code) => code === "DEPARTMENT_CREATE").map(({ id }) => id))
      .not.toContain("CREATE_LOCATION");
  });

  it("targets the location and department page as a modal", () => {
    expect(COPILOT_ACTIONS.filter(({ id }) => id === "CREATE_LOCATION" || id === "CREATE_DEPARTMENT"))
      .toEqual(expect.arrayContaining([
        expect.objectContaining({ id: "CREATE_LOCATION", targetRoute: "/location-department", openMode: "modal" }),
        expect.objectContaining({ id: "CREATE_DEPARTMENT", targetRoute: "/location-department", openMode: "modal" }),
      ]));
  });

  it("declares a domain and starter prompt for every User Management action", () => {
    expect(COPILOT_ACTIONS).toHaveLength(8);
    expect(COPILOT_ACTIONS.every(({ domain }) => domain === "usermanagement")).toBe(true);
    expect(COPILOT_ACTIONS.every(({ starterPrompt }) => Boolean(starterPrompt?.trim()))).toBe(true);
  });

  it("allows arbitrary domain action IDs through the shared permission filter", () => {
    const courseActions = defineCopilotActions([{
      id: "CREATE_COURSE",
      label: "Create Course",
      requiredPermission: "COURSE_CREATE",
      targetRoute: "/courses/create",
      openMode: "page",
      domain: "course",
      starterPrompt: "Create a course",
    }] as const);

    expect(getAllowedCopilotActions((code) => code === "COURSE_CREATE", courseActions).map(({ id }) => id))
      .toEqual(["CREATE_COURSE"]);
    expect(getAllowedCopilotActions(() => false, courseActions)).toEqual([]);
  });

  it("uses canonical v1 paths for text and audio planning", async () => {
    const plan = {
      status: "READY" as const,
      actionId: "CREATE_COURSE",
      targetRoute: "/courses/create",
      openMode: "page" as const,
      transcript: "Create a course",
      assistantMessage: "Review the draft.",
      fields: {},
      missingFields: [],
      warnings: [],
    };
    const metadata = { currentRoute: "/dashboard", allowedActionIds: ["CREATE_COURSE"], history: [] };
    const textRequest = { ...metadata, message: "Create a course" };
    post.mockReset().mockResolvedValue({ data: plan });

    await copilotApi.planText(textRequest);
    await copilotApi.planAudio(new Blob(["voice"], { type: "audio/webm" }), metadata);

    expect(post).toHaveBeenNthCalledWith(1, "/v1/copilot/plan", textRequest);
    expect(post).toHaveBeenNthCalledWith(2, "/v1/copilot/plan-audio", expect.any(FormData), {
      headers: { "Content-Type": "multipart/form-data" },
    });
  });

  it("passes supplied abort signals through planner and transcription requests", async () => {
    const plan = {
      status: "READY" as const, actionId: "CREATE_COURSE", targetRoute: "/courses/create", openMode: "page" as const,
      transcript: "Create a course", assistantMessage: "Review the draft.", fields: {}, missingFields: [], warnings: [],
    };
    post.mockReset().mockResolvedValueOnce({ data: plan }).mockResolvedValueOnce({ data: plan })
      .mockResolvedValueOnce({ data: { transcript: "spoken words" } });
    const metadata = { currentRoute: "/dashboard", allowedActionIds: ["CREATE_COURSE"], history: [] };
    const request = { ...metadata, message: "Create a course" };
    const signal = new AbortController().signal;

    await copilotApi.planText(request, signal);
    await copilotApi.planAudio(new Blob(["voice"], { type: "audio/webm" }), metadata, signal);
    await copilotApi.transcribeAudio(new Blob(["voice"], { type: "audio/webm" }), signal);

    expect(post).toHaveBeenNthCalledWith(1, "/v1/copilot/plan", request, { signal });
    expect(post).toHaveBeenNthCalledWith(2, "/v1/copilot/plan-audio", expect.any(FormData), {
      headers: { "Content-Type": "multipart/form-data" }, signal,
    });
    expect(post).toHaveBeenNthCalledWith(3, "/v1/copilot/transcribe-audio", expect.any(FormData), {
      headers: { "Content-Type": "multipart/form-data" }, signal,
    });
  });
});
