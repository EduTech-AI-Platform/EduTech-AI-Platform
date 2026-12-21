import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, PenSquare, ClipboardList } from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { assessmentTypeApi } from "../../api/assessment-type.api";
import type { AssessmentTypeDTO } from "../../types/assessment-type.types";

function formatDate(val?: string): string {
  if (!val) return "—";
  const d = new Date(val);
  return isNaN(d.getTime()) ? val : d.toLocaleString();
}

export function AssessmentTypeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: item, isLoading, isError } = useQuery<AssessmentTypeDTO>({
    queryKey: ["assessment-type-detail", id],
    queryFn: () => assessmentTypeApi.getById(id as string),
    enabled: !!id,
  });

  if (!id) {
    return (
      <MainLayout pathName={{ "assessment-types": "Assessment Types", detail: "Detail" }}>
        <Card className="max-w-xl mx-auto mt-8">
          <CardHeader>
            <CardTitle>Missing Assessment Type ID</CardTitle>
          </CardHeader>
          <CardFooter>
            <Button variant="outline" onClick={() => navigate("/assessment-types")}>
              <ArrowLeft className="h-4 w-4 mr-2" /> Back to Assessment Types
            </Button>
          </CardFooter>
        </Card>
      </MainLayout>
    );
  }

  return (
    <MainLayout pathName={{ "assessment-types": "Assessment Types", detail: item?.code || "Detail" }}>
      <div className="max-w-2xl mx-auto w-full pb-8">
        <div className="flex items-center justify-between mb-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/assessment-types")}
            className="gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Assessment Types
          </Button>

          {item && (
            <Button size="sm" asChild className="gap-2">
              <Link to={`/assessment-types/${id}/edit`}>
                <PenSquare className="h-4 w-4" />
                Edit Assessment Type
              </Link>
            </Button>
          )}
        </div>

        {isLoading ? (
          <Card className="p-8 text-center text-muted-foreground">
            Loading assessment type details...
          </Card>
        ) : isError || !item ? (
          <Card className="p-8 text-center text-destructive">
            Failed to load assessment type details.
          </Card>
        ) : (
          <Card className="border shadow-xs">
            <CardHeader className="border-b bg-muted/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <ClipboardList className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-xl font-bold">{item.name}</CardTitle>
                  <p className="text-xs text-muted-foreground mt-0.5">Code: {item.code}</p>
                </div>
                <div className="ml-auto">
                  <Badge variant={item.isActive ? "default" : "secondary"}>
                    {item.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-5 space-y-4">
              <dl className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 text-sm">
                <div>
                  <dt className="text-muted-foreground font-medium text-xs">Type Code</dt>
                  <dd className="font-mono font-semibold mt-0.5">{item.code}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground font-medium text-xs">Type Name</dt>
                  <dd className="font-medium mt-0.5">{item.name}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground font-medium text-xs">Display Order</dt>
                  <dd className="font-medium mt-0.5">{item.displayOrder ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground font-medium text-xs">Status</dt>
                  <dd className="mt-0.5">
                    <Badge variant={item.isActive ? "default" : "secondary"} className="text-xs">
                      {item.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground font-medium text-xs">Created At</dt>
                  <dd className="text-muted-foreground mt-0.5 text-xs">{formatDate(item.createdAt)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground font-medium text-xs">Updated At</dt>
                  <dd className="text-muted-foreground mt-0.5 text-xs">{formatDate(item.updatedAt)}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        )}
      </div>
    </MainLayout>
  );
}
