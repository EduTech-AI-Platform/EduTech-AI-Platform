import { useState } from "react";
import { Outlet } from "react-router-dom";
import { MainLayoutFrame } from "./MainLayout";
import { LayoutTitlesContext, type LayoutPageOptions } from "./layout-context";

export function PersistentMainLayout() {
    const [pageOptions, setPageOptions] = useState<LayoutPageOptions>({ pathName: {} });
    return (
        <LayoutTitlesContext.Provider value={setPageOptions}>
            <MainLayoutFrame {...pageOptions}><Outlet /></MainLayoutFrame>
        </LayoutTitlesContext.Provider>
    );
}
