import { memo, useState } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";

import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "@/shared/components/ui/collapsible";

import {
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem
} from "@/shared/components/ui/sidebar";

type NavItem = {
    title: string;
    url: string;
    icon: LucideIcon;
};

export const NavMain = memo(function NavMain({
    title,
    items,
    sidebarState,
    activeUrl,
}: {
    title: string;
    items: NavItem[];
    sidebarState: "expanded" | "collapsed";
    activeUrl?: string;
}) {
    const groupActive = Boolean(activeUrl);
    const [expansion, setExpansion] = useState({ activeUrl, open: groupActive });
    // Keep manual expansion while navigating; open the newly selected group.
    if (expansion.activeUrl !== activeUrl) {
        setExpansion({ activeUrl, open: activeUrl ? true : expansion.open });
    }

    /* ================= COLLAPSED =================
       icons only
    ============================================= */
    if (sidebarState !== "expanded") {
        return (
            <>
                {items.map((item) => (
                    <SidebarMenuItem
                        key={item.url}
                        className="flex justify-center"
                    >
                        <SidebarMenuButton
                            asChild
                            tooltip={item.title}
                            isActive={item.url === activeUrl}
                            className="
                            !p-0
                            flex
                            items-center
                            justify-center

                            data-[active=true]:!bg-blue-800
                            data-[active=true]:!text-white
                        "
                        >
                            <Link
                                to={item.url}
                                aria-current={item.url === activeUrl ? "page" : undefined}
                                className="
                                flex
                                h-9
                                w-9
                                items-center
                                justify-center
                                rounded-[10px]
                                transition-colors
                            "
                            >
                                <item.icon className="h-5 w-5" />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                ))}
            </>
        );
    }

    /* ================= EXPANDED =================
             module group + collapsible
    ============================================= */
    return (
        <Collapsible
            key={title}
            asChild
            open={expansion.open}
            onOpenChange={(open) => setExpansion({ activeUrl, open })}
            className="group/collapsible"
        >
            <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                    <SidebarMenuButton
                        tooltip={title}
                        isActive={groupActive}
                        className="
                            data-[active=true]:data-[state=closed]:bg-blue-800
                            data-[active=true]:data-[state=closed]:text-white
                        "
                    >
                        <span>{title}</span>
                        <ChevronRight
                            className="
                                ml-auto
                                transition-transform
                                duration-200
                                group-data-[state=open]/collapsible:rotate-90
                            "
                        />
                    </SidebarMenuButton>
                </CollapsibleTrigger>

                <CollapsibleContent>
                    <SidebarMenuSub>
                        {items.map((subItem) => (
                            <SidebarMenuSubItem key={subItem.url}>
                                <SidebarMenuSubButton
                                    asChild
                                    isActive={subItem.url === activeUrl}
                                    className="
                                        group
                                        data-[active=true]:bg-blue-800
                                        data-[active=true]:text-white
                                    "
                                >
                                    <Link
                                        to={subItem.url}
                                        aria-current={subItem.url === activeUrl ? "page" : undefined}
                                        className="flex items-center gap-2"
                                    >
                                        <subItem.icon className="h-4 w-4 group-data-[active=true]:text-white" />
                                        <span>{subItem.title}</span>
                                    </Link>
                                </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                        ))}
                    </SidebarMenuSub>
                </CollapsibleContent>
            </SidebarMenuItem>
        </Collapsible>
    );
});
