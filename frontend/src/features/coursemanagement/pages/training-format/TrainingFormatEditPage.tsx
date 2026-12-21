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
import { trainingFormatApi } from "../../api/training-format.api";
import type { TrainingFormatRequestDTO, TrainingFormatDTO } from "../../types/training-format.types";

export function TrainingFormatEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<TrainingFormatRequestDTO>({
    code: "",
    name: "",
    displayOrder: 1,
    isActive: true,
  });

  const { data: item, isLoading } = useQuery<TrainingFormatDTO>({
    queryKey: ["training-format-edit", id],
    queryFn: () => trainingFormatApi.getById(id as string),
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
    mutationFn: (payload: TrainingFormatRequestDTO) =>
      trainingFormatApi.update(id as string, payload as any),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["training_format"] }),
        queryClient.invalidateQueries({ queryKey: ["training-formats-select"] }),
        queryClient.invalidateQueries({ queryKey: ["relation", "topic_activity", "trainingFormatId"] }),
      ]);
      await queryClient.invalidateQueries({ queryKey: ["training-format-edit", id] });
      await queryClient.invalidateQueries({ queryKey: ["training-format-detail", id] });
      toast.success("Training Format updated successfully.");
      navigate("/training-formats");
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || "Failed to update training format.";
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
      <MainLayout pathName={{ "training-formats": "Training Formats", edit: "Edit" }}>
        <Card className="max-w-xl mx-auto mt-8">
          <CardHeader>
            <CardTitle>Missing Format ID</CardTitle>
          </CardHeader>
          <CardFooter>
            <Button variant="outline" onClick={() => navigate("/training-formats")}>
              Back to Training Formats
            </Button>
          </CardFooter>
        </Card>
      </MainLayout>
    );
  }

  return (
    <MainLayout pathName={{ "training-formats": "Training Formats", edit: `Edit ${form.code || "Format"}` }}>
      <div className="max-w-2xl mx-auto w-full pb-8">
        {isLoading ? (
          <div className="h-48 flex items-center justify-center text-muted-foreground gap-2">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>Loading format data...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <Card className="border shadow-xs">
              <CardHeader className="border-b bg-muted/10 pb-4">
                <CardTitle className="text-xl font-bold">Edit Training Format: {form.code}</CardTitle>
                <CardDescription>Update format code, display name, and sorting order.</CardDescription>
              </CardHeader>

              <CardContent className="space-y-4 pt-5">
                <div className="space-y-1.5">
                  <Label htmlFor="code" className="font-medium text-sm">
                    Format Code <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="code"
                    value={form.code}
                    onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="name" className="font-medium text-sm">
                    Format Name <span className="text-destructive">*</span>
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
                    min="0"
                    value={form.displayOrder}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, displayOrder: parseInt(e.target.value, 10) || 0 }))
                    }
                    required
                  />
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <Switch
                    id="isActive"
                    checked={form.isActive ?? true}
                    onCheckedChange={(checked) => setForm((p) => ({ ...p, isActive: checked }))}
                  />
                  <Label htmlFor="isActive" className="text-sm font-medium cursor-pointer">
                    Active
                  </Label>
                </div>
              </CardContent>

              <CardFooter className="flex justify-end gap-3 border-t bg-muted/5 py-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate("/training-formats")}
                  disabled={updateMutation.isPending}
                >
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="bg-primary text-primary-foreground gap-2 font-medium"
                  disabled={updateMutation.isPending}
                >
                  {updateMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Updating...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      Update Format
                    </>
                  )}
                </Button>
              </CardFooter>
            </Card>
          </form>
        )}
      </div>
    </MainLayout>
  );
}
