import { Link } from "react-router-dom";
import { useCurrentAccess } from "@/shared/hooks/useCurrentAccess";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { PageScaffold } from "@/shared/components/page/PageScaffold";

const CATALOGS = [
  { title: "Skills", path: "/skills", sourcePaths: ["/skills"] },
  { title: "Skill Categories", path: "/skill-categories", sourcePaths: ["/skill-categories"] },
  { title: "User Levels", path: "/user-levels", sourcePaths: ["/user-levels"] },
  { title: "Locations & Departments", path: "/location-department", sourcePaths: ["/location-department", "/locations", "/departments"] },
];

export default function ReferenceCatalogsPage() {
  const access = useCurrentAccess();
  const { hasPermission } = usePermissions();
  const availableMenus = access.data?.menuGroups.flatMap((group) => group.modules) ?? [];
  const catalogs = CATALOGS.filter((catalog) =>
    availableMenus.some((menu) =>
      catalog.sourcePaths.includes(menu.url)
      && (!menu.requiredPermissionCode || hasPermission(menu.requiredPermissionCode)),
    ),
  );

  return (
    <PageScaffold
      title="Reference Catalogs"
      description="Browse the shared catalogs available to your account. Editing remains restricted to global administrators."
      pathName={{ "reference-catalogs": "Reference Catalogs" }}
    >
      {access.isPending ? (
        <p role="status" className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">Loading available catalogs…</p>
      ) : access.isError ? (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-card p-6 text-sm text-destructive">Could not load the available catalogs. Refresh the page and try again.</p>
      ) : catalogs.length === 0 ? (
        <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">No reference catalogs are available for your current permissions.</p>
      ) : (
        <nav aria-label="Available reference catalogs" className="max-w-3xl divide-y rounded-lg border bg-card">
          {catalogs.map((catalog) => (
            <Link
              key={catalog.path}
              to={catalog.path}
              className="flex min-h-14 items-center justify-between gap-4 px-4 py-3 text-sm font-medium hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>{catalog.title}</span>
              <span aria-hidden="true" className="text-muted-foreground">Open</span>
            </Link>
          ))}
        </nav>
      )}
    </PageScaffold>
  );
}
