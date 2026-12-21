import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2, PenSquare } from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { PermissionGate } from "@/shared/components/PermissionGate";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { staffRoleApi } from "../../api/staff-role.api";

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export function StaffRoleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const validId =
    /^\d+$/.test(id ?? "") && Number.isSafeInteger(Number(id)) && Number(id) > 0;
  const query = useQuery({
    queryKey: ["staff-role-detail", id],
    queryFn: () => staffRoleApi.getById(id ?? ""),
    enabled: validId,
  });
  const item = query.data;

  return (
    <MainLayout
      pathName={{
        "staff-roles": "Staff Roles",
        detail: item?.name || item?.code || "Detail",
      }}
    >
      <div className="mx-auto w-full max-w-2xl space-y-4 pb-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            variant="ghost"
            onClick={() => navigate("/staff-roles")}
          >
            <ArrowLeft className="h-4 w-4" /> Back to Staff Roles
          </Button>
          {validId && item && !query.isError && (
            <PermissionGate permission="STAFF_ROLE_UPDATE">
              <Button asChild>
                <Link to={`/staff-roles/${item.id}/edit`}>
                  <PenSquare className="h-4 w-4" /> Edit Staff Role
                </Link>
              </Button>
            </PermissionGate>
          )}
        </div>
        {!validId ? (
          <Card className="p-6 text-center">
            <p role="alert">Invalid Staff Role ID.</p>
          </Card>
        ) : query.isLoading ? (
          <p
            role="status"
            className="flex items-center justify-center gap-2 p-6 text-muted-foreground"
          >
            <Loader2 className="h-5 w-5 animate-spin" /> Loading staff role
            details...
          </p>
        ) : query.isError || !item ? (
          <Card className="space-y-3 p-6 text-center">
            <p role="alert" className="text-destructive">
              Failed to load staff role details.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() => void query.refetch()}
            >
              Retry
            </Button>
          </Card>
        ) : (
          <Card className="overflow-hidden border shadow-xs">
            <CardHeader className="border-b bg-muted/10 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-primary/10 px-2 py-1 font-mono text-xs font-bold text-primary [overflow-wrap:anywhere]">
                  {item.code}
                </span>
                <Badge variant={item.isActive ? "default" : "secondary"}>
                  {item.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>
              <CardTitle className="text-2xl [overflow-wrap:anywhere]">
                <h1>{item.name}</h1>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-5">
              <dl className="divide-y rounded-lg border text-sm">
                {[
                  { label: "Code", value: item.code },
                  { label: "Name", value: item.name },
                  { label: "Description", value: item.description || "—" },
                  {
                    label: "Status",
                    value: item.isActive ? "Active" : "Inactive",
                  },
                  { label: "Created At", value: formatDate(item.createdAt) },
                  { label: "Updated At", value: formatDate(item.updatedAt) },
                  { label: "Created By", value: item.createdBy ?? "—" },
                  { label: "Updated By", value: item.updatedBy ?? "—" },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="grid grid-cols-1 gap-1 p-3 sm:grid-cols-[140px_1fr] sm:gap-4"
                  >
                    <dt className="font-medium text-muted-foreground">
                      {row.label}
                    </dt>
                    <dd className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
        )}
      </div>
    </MainLayout>
  );
}
