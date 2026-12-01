import { useState, useEffect, type FormEvent } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Save, Loader2 } from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { toast } from "sonner";
import { assessmentTypeApi } from "../../api/assessment-type.api";
import type { AssessmentTypeRequestDTO, AssessmentTypeDTO } from "../../types/assessment-type.types";

export function AssessmentTypeEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<AssessmentTypeRequestDTO>({
    code: "",
    name: "",
    displayOrder: 1,
    isActive: true,
  });

  const { data: item, isLoading } = useQuery<AssessmentTypeDTO>({
    queryKey: ["assessment-type-edit", id],
    queryFn: () => assessmentTypeApi.getById(id as string),
    enabled: !!id,
  });

  useEffect(() => {
    if (item) {
      setForm({
        id: item.id,
        code: item.code,
        name: item.name,
        displayOrder: item.displayOrder ?? 1,
        isActive: item.isActive ?? true,
      });
    }
  }, [item]);

  const updateMutation = useMutation({
    mutationFn: (payload: AssessmentTypeRequestDTO) =>
      assessmentTypeApi.update(id as string, payload as any),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["assessment_type"] }),
        queryClient.invalidateQueries({ queryKey: ["assessment-types-options"] }),
        queryClient.invalidateQueries({ queryKey: ["assessment-type-edit", id] }),
        queryClient.invalidateQueries({ queryKey: ["assessment-type-detail", id] }),
      ]);
      toast.success("Assessment Type updated successfully.");
      navigate("/assessment-types");
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || "Failed to update assessment type.";
      toast.error(msg);
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.code.trim()) {
      toast.error("Code is required.");
      return;
    }
    if (!form.name.trim()) {
      toast.error("Name is required.");
      return;
    }
    updateMutation.mutate(form);
  };

  if (!id) {
    return (
      <MainLayout pathName={{ "assessment-types": "Assessment Types", edit: "Edit" }}>
        <Card className="max-w-xl mx-auto mt-8">
          <CardHeader>
            <CardTitle>Missing Assessment Type ID</CardTitle>
          </CardHeader>
          <CardFooter>
            <Button variant="outline" onClick={() => navigate("/assessment-types")}>
              Back to Assessment Types
            </Button>
          </CardFooter>
        </Card>
      </MainLayout>
    );
  }

  return (
    <MainLayout pathName={{ "assessment-types": "Assessment Types", edit: `Edit ${form.code || "Type"}` }}>
      <div className="max-w-2xl mx-auto w-full pb-8">
        {isLoading ? (
          <div className="flex h-64 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <Card className="border shadow-xs">
              <CardHeader className="border-b bg-muted/10 pb-4">
                <CardTitle className="text-xl font-bold">Edit Assessment Type</CardTitle>
                <CardDescription>
                  Update details for assessment type #{id} ({form.code})
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4 pt-5">
                <div className="space-y-1.5">
                  <Label htmlFor="code" className="font-medium text-sm">
                    Type Code <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="code"
                    value={form.code}
                    onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="name" className="font-medium text-sm">
                    Type Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="name"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="displayOrder" className="font-medium text-sm">
                    Display Order <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="displayOrder"
                    type="number"
                    min={1}
                    value={form.displayOrder}
                    onChange={(e) => setForm((p) => ({ ...p, displayOrder: parseInt(e.target.value) || 1 }))}
                    required
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/20">
                  <div className="space-y-0.5">
                    <Label htmlFor="isActive" className="text-sm font-medium">Status</Label>
                    <p className="text-xs text-muted-foreground">
                      Active assessment types are available across topics.
                    </p>
                  </div>
                  <Switch
                    id="isActive"
                    checked={form.isActive}
                    onCheckedChange={(checked) => setForm((p) => ({ ...p, isActive: checked }))}
                  />
                </div>
              </CardContent>

              <CardFooter className="flex justify-between border-t bg-muted/5 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate("/assessment-types")}
                >
                  <ArrowLeft className="h-4 w-4 mr-2" /> Cancel
                </Button>
                <Button type="submit" disabled={updateMutation.isPending} className="gap-2">
                  {updateMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save Changes
                </Button>
              </CardFooter>
            </Card>
          </form>
        )}
      </div>
    </MainLayout>
  );
}
