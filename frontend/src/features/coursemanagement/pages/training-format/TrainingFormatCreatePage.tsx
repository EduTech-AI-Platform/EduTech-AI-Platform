import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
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
import type { TrainingFormatRequestDTO } from "../../types/training-format.types";

export function TrainingFormatCreatePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<TrainingFormatRequestDTO>({
    code: "",
    name: "",
    displayOrder: 1,
    isActive: true,
  });

  const createMutation = useMutation({
    mutationFn: (payload: TrainingFormatRequestDTO) => trainingFormatApi.create(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["training_format"] }),
        queryClient.invalidateQueries({ queryKey: ["training-formats-select"] }),
        queryClient.invalidateQueries({ queryKey: ["relation", "topic_activity", "trainingFormatId"] }),
      ]);
      toast.success("Training Format created successfully.");
      navigate("/training-formats");
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || "Failed to create training format.";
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
    createMutation.mutate(form);
  };

  return (
    <MainLayout pathName={{ "training-formats": "Training Formats", create: "Create" }}>
      <div className="max-w-2xl mx-auto w-full pb-8">
        <form onSubmit={handleSubmit}>
          <Card className="border shadow-xs">
            <CardHeader className="border-b bg-muted/10 pb-4">
              <CardTitle className="text-xl font-bold">Create Training Format</CardTitle>
              <CardDescription>
                Define a new training delivery format (e.g., Online, Offline, Hybrid, Blended).
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4 pt-5">
              <div className="space-y-1.5">
                <Label htmlFor="code" className="font-medium text-sm">
                  Format Code <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="code"
                  placeholder="e.g. ONLINE, OFFLINE, HYBRID"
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
                  placeholder="e.g. Online Virtual Classroom, In-person Training"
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
                disabled={createMutation.isPending}
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-primary text-primary-foreground gap-2 font-medium"
                disabled={createMutation.isPending}
              >
                {createMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Save Format
                  </>
                )}
              </Button>
            </CardFooter>
          </Card>
        </form>
      </div>
    </MainLayout>
  );
}
