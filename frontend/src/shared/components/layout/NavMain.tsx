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

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";

export type NavLink = {
    title: string;
    url: string;
    icon: LucideIcon;
};

export type NavItem = {
    title: string;
    icon: LucideIcon;
    url?: string;
    children?: NavLink[];
};

function NestedNavItem({ item, activeUrl }: { item: NavItem; activeUrl?: string }) {
    const children = item.children ?? [];
    const selectedChildUrl = children.some((child) => child.url === activeUrl) ? activeUrl : undefined;
    const [expansion, setExpansion] = useState({ activeUrl: selectedChildUrl, open: Boolean(selectedChildUrl) });
    if (expansion.activeUrl !== selectedChildUrl) {
        setExpansion({ activeUrl: selectedChildUrl, open: selectedChildUrl ? true : expansion.open });
    }
    const isActive = Boolean(selectedChildUrl);

    return (
        <Collapsible
            asChild
            open={expansion.open}
            onOpenChange={(open) => setExpansion({ activeUrl: selectedChildUrl, open })}
            className="group/monitoring"
        >
            <SidebarMenuSubItem>
                <CollapsibleTrigger asChild>
                    <SidebarMenuSubButton
                        asChild
                        isActive={isActive}
                        className="data-[active=true]:bg-blue-800 data-[active=true]:text-white"
                    >
                        <button type="button" aria-expanded={expansion.open}>
                            <item.icon />
                            <span>{item.title}</span>
                            <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/monitoring:rotate-90" />
                        </button>
                    </SidebarMenuSubButton>
                </CollapsibleTrigger>

                <CollapsibleContent>
                    <SidebarMenuSub>
                        {children.map((child) => (
                            <SidebarMenuSubItem key={child.url}>
                                <SidebarMenuSubButton
                                    asChild
                                    isActive={child.url === activeUrl}
                                    className="group data-[active=true]:bg-blue-800 data-[active=true]:text-white"
                                >
                                    <Link to={child.url} aria-current={child.url === activeUrl ? "page" : undefined} className="flex items-center gap-2">
                                        <child.icon className="group-data-[active=true]:text-white" />
                                        <span>{child.title}</span>
                                    </Link>
                                </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                        ))}
                    </SidebarMenuSub>
                </CollapsibleContent>
            </SidebarMenuSubItem>
        </Collapsible>
    );
}

function sameItems(previous: NavItem[], next: NavItem[]): boolean {
    if (previous === next) return true;
    return previous.length === next.length && previous.every((item, index) => {
        const current = next[index];
        return item.title === current.title && item.url === current.url && item.icon === current.icon
            && sameItems(item.children ?? [], current.children ?? []);
    });
}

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
                    item.children?.length ? (
                        <DropdownMenu key={item.title}>
                            <SidebarMenuItem className="flex justify-center">
                                <SidebarMenuButton
                                    asChild
                                    tooltip={item.title}
                                    isActive={item.children.some((child) => child.url === activeUrl)}
                                    className="!p-0 flex items-center justify-center data-[active=true]:!bg-blue-800 data-[active=true]:!text-white"
                                >
                                    <DropdownMenuTrigger asChild>
                                        <button type="button" aria-label={item.title}>
                                            <item.icon className="h-5 w-5" />
                                        </button>
                                    </DropdownMenuTrigger>
                                </SidebarMenuButton>
                                <DropdownMenuContent side="right" align="start">
                                    <DropdownMenuLabel>{item.title}</DropdownMenuLabel>
                                    <DropdownMenuGroup>
                                        {item.children.map((child) => (
                                            <DropdownMenuItem key={child.url} asChild>
                                                <Link to={child.url} aria-current={child.url === activeUrl ? "page" : undefined}>
                                                    <child.icon />
                                                    <span>{child.title}</span>
                                                </Link>
                                            </DropdownMenuItem>
                                        ))}
                                    </DropdownMenuGroup>
                                </DropdownMenuContent>
                            </SidebarMenuItem>
                        </DropdownMenu>
                    ) : item.url ? (
                        <SidebarMenuItem key={item.url} className="flex justify-center">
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
                    ) : null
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
                        {items.map((subItem) => subItem.children?.length ? (
                            <NestedNavItem key={subItem.title} item={subItem} activeUrl={activeUrl} />
                        ) : subItem.url ? (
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
                        ) : null)}
                    </SidebarMenuSub>
                </CollapsibleContent>
            </SidebarMenuItem>
        </Collapsible>
    );
}, (previous, next) => previous.title === next.title
    && previous.activeUrl === next.activeUrl
    && previous.sidebarState === next.sidebarState
    && sameItems(previous.items, next.items));
