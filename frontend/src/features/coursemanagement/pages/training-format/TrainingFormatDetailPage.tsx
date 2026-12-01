import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, PenSquare, Folder } from "lucide-react";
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
import { trainingFormatApi } from "../../api/training-format.api";
import type { TrainingFormatDTO } from "../../types/training-format.types";

function formatDate(val?: string): string {
  if (!val) return "—";
  const d = new Date(val);
  return isNaN(d.getTime()) ? val : d.toLocaleString();
}

export function TrainingFormatDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: item, isLoading, isError } = useQuery<TrainingFormatDTO>({
    queryKey: ["training-format-detail", id],
    queryFn: () => trainingFormatApi.getById(id as string),
    enabled: !!id,
  });

  if (!id) {
    return (
      <MainLayout pathName={{ "training-formats": "Training Formats", detail: "Detail" }}>
        <Card className="max-w-xl mx-auto mt-8">
          <CardHeader>
            <CardTitle>Missing Format ID</CardTitle>
          </CardHeader>
          <CardFooter>
            <Button variant="outline" onClick={() => navigate("/training-formats")}>
              <ArrowLeft className="h-4 w-4 mr-2" /> Back to Training Formats
            </Button>
          </CardFooter>
        </Card>
      </MainLayout>
    );
  }

  return (
    <MainLayout pathName={{ "training-formats": "Training Formats", detail: item?.code || "Detail" }}>
      <div className="max-w-2xl mx-auto w-full pb-8">
        <div className="flex items-center justify-between mb-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/training-formats")}
            className="gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Training Formats</span>
          </Button>

          <Button asChild className="gap-2 bg-primary text-primary-foreground font-medium">
            <Link to={`/training-formats/${id}/edit`}>
              <PenSquare className="h-4 w-4" />
              <span>Edit Format</span>
            </Link>
          </Button>
        </div>

        {isLoading ? (
          <div className="h-48 flex items-center justify-center text-muted-foreground">
            Loading format details...
          </div>
        ) : isError || !item ? (
          <Card className="p-6 text-center text-destructive">
            Failed to load training format details.
          </Card>
        ) : (
          <Card className="border shadow-xs">
            <CardHeader className="border-b bg-muted/10 pb-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded bg-primary/10 text-primary">
                      {item.code}
                    </span>
                    <Badge
                      variant="outline"
                      className={
                        item.isActive
                          ? "bg-emerald-50 text-emerald-600 border-emerald-200"
                          : "bg-rose-50 text-rose-600 border-rose-200"
                      }
                    >
                      {item.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  <CardTitle className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
                    <Folder className="h-6 w-6 text-primary" />
                    {item.name}
                  </CardTitle>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-6 space-y-4">
              <div className="rounded-xl border divide-y bg-muted/10 text-sm">
                <div className="flex justify-between p-3.5">
                  <span className="text-muted-foreground">Format Code</span>
                  <span className="font-semibold text-foreground">{item.code}</span>
                </div>

                <div className="flex justify-between p-3.5">
                  <span className="text-muted-foreground">Format Name</span>
                  <span className="font-medium text-foreground">{item.name}</span>
                </div>

                <div className="flex justify-between p-3.5">
                  <span className="text-muted-foreground">Display Order</span>
                  <span className="font-semibold text-foreground">{item.displayOrder}</span>
                </div>

                <div className="flex justify-between p-3.5">
                  <span className="text-muted-foreground">Status</span>
                  <span className="font-medium text-foreground">
                    {item.isActive ? "Active (In use)" : "Inactive"}
                  </span>
                </div>

                <div className="flex justify-between p-3.5">
                  <span className="text-muted-foreground">Created At</span>
                  <span className="font-medium text-foreground">{formatDate(item.createdAt)}</span>
                </div>

                <div className="flex justify-between p-3.5">
                  <span className="text-muted-foreground">Last Updated At</span>
                  <span className="font-medium text-foreground">{formatDate(item.updatedAt)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </MainLayout>
  );
}
