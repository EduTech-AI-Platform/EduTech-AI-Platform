import { useState } from "react";
import { Outlet } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { copilotApi } from "@/shared/components/copilot/copilot.api";
import { AiCopilotButton } from "@/shared/components/copilot/AiCopilotButton";
import { AiCopilotDrawer } from "@/shared/components/copilot/AiCopilotDrawer";
import { CopilotProvider } from "@/shared/components/copilot/CopilotContext";
import { MainLayoutFrame } from "./MainLayout";
import { LayoutTitlesContext, type LayoutPageOptions } from "./layout-context";

function CopilotControls() {
    const { user, access, isAccessError } = usePermissions();
    const { data = [], isError } = useQuery({
        queryKey: ["copilot-queries", user?.email, access?.permissionScopes, access?.roleAssignments],
        queryFn: copilotApi.queries,
        enabled: !!access && !isAccessError,
        retry: false,
        refetchInterval: 60_000,
    });
    const queries = !access || isError || isAccessError ? [] : data;
    return <>
        <AiCopilotButton hasQueries={queries.length > 0} />
        <AiCopilotDrawer queries={queries} />
    </>;
}

export function PersistentMainLayout() {
    const [pageOptions, setPageOptions] = useState<LayoutPageOptions>({ pathName: {} });
    return (
        <LayoutTitlesContext.Provider value={setPageOptions}>
            <CopilotProvider>
                <MainLayoutFrame {...pageOptions}><Outlet /></MainLayoutFrame>
                <CopilotControls />
            </CopilotProvider>
        </LayoutTitlesContext.Provider>
    );
}
