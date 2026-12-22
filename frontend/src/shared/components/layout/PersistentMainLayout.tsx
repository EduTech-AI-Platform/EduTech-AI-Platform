import { useState } from "react";
import { Outlet } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { usePermissions } from "@/shared/hooks/usePermissions";
import type { CopilotEffectivePolicy } from "@/shared/components/copilot/copilot.types";
import { copilotApi } from "@/shared/components/copilot/copilot.api";
import { AiCopilotButton } from "@/shared/components/copilot/AiCopilotButton";
import { AiCopilotDrawer } from "@/shared/components/copilot/AiCopilotDrawer";
import { CopilotProvider } from "@/shared/components/copilot/CopilotContext";
import { MainLayoutFrame } from "./MainLayout";
import { LayoutTitlesContext, type LayoutPageOptions } from "./layout-context";

const disabledPolicy: CopilotEffectivePolicy = {
  enabled: false,
  voiceEnabled: false,
  directCreateEnabled: false,
  batchCreateEnabled: false,
  allowedActionIds: [],
  queries: [],
};

function isEffectivePolicy(
  value: CopilotEffectivePolicy | undefined,
): value is CopilotEffectivePolicy {
  return (
    !!value &&
    typeof value.enabled === "boolean" &&
    typeof value.voiceEnabled === "boolean" &&
    typeof value.directCreateEnabled === "boolean" &&
    typeof value.batchCreateEnabled === "boolean" &&
    Array.isArray(value.allowedActionIds) &&
    value.allowedActionIds.every(
      (id) => typeof id === "string" && id.trim().length > 0,
    ) &&
    Array.isArray(value.queries) &&
    value.queries.every(
      (query) =>
        query !== null &&
        typeof query === "object" &&
        typeof query.id === "string" &&
        query.id.trim().length > 0 &&
        typeof query.title === "string" &&
        typeof query.example === "string",
    )
  );
}

function CopilotControls() {
  const { user, access, isAccessError } = usePermissions();
  const { data = [], isError } = useQuery({
    queryKey: [
      "copilot-queries",
      user?.email,
      access?.permissionScopes,
      access?.roleAssignments,
    ],
    queryFn: copilotApi.queries,
    enabled: !!access && !isAccessError,
    retry: false,
    refetchOnMount: "always",
    refetchInterval: 60_000,
  });
  const effectivePolicy =
    !user?.email ||
    !access ||
    isAccessError ||
    isError ||
    !isFetchedAfterMount ||
    fetchStatus === "paused" ||
    !isEffectivePolicy(data)
      ? disabledPolicy
      : data;
  return (
    <>
      <AiCopilotButton effectivePolicy={effectivePolicy} />
      <AiCopilotDrawer effectivePolicy={effectivePolicy} />
    </>
  );
}

export function PersistentMainLayout() {
  const [pageOptions, setPageOptions] = useState<LayoutPageOptions>({
    pathName: {},
  });
  return (
    <LayoutTitlesContext.Provider value={setPageOptions}>
      <CopilotProvider>
        <MainLayoutFrame {...pageOptions}>
          <Outlet />
        </MainLayoutFrame>
        <CopilotControls />
      </CopilotProvider>
    </LayoutTitlesContext.Provider>
  );
}
