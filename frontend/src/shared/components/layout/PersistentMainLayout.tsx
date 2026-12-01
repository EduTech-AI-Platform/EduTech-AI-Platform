import { useState } from "react";
import { Outlet } from "react-router-dom";
import { MainLayoutFrame } from "./MainLayout";
import { LayoutTitlesContext, type LayoutPathTitles } from "./layout-context";

export function PersistentMainLayout() {
    const [titles, setTitles] = useState<LayoutPathTitles>({});
    return (
        <LayoutTitlesContext.Provider value={setTitles}>
            <MainLayoutFrame pathName={titles}><Outlet /></MainLayoutFrame>
        </LayoutTitlesContext.Provider>
    );
}
