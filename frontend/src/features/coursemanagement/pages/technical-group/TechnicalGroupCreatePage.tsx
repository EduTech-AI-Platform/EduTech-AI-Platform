import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Save, Loader2, FolderPlus } from "lucide-react";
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
import { technicalGroupApi } from "../../api/technical-group.api";
import type { TechnicalGroupRequestDTO } from "../../types/technical-group.types";

export function TechnicalGroupCreatePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<TechnicalGroupRequestDTO>({
    code: "",
    name: "",
    isActive: true,
  });

  const createMutation = useMutation({
    mutationFn: (payload: TechnicalGroupRequestDTO) => technicalGroupApi.createTechnicalGroup(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["technical-groups-list"] });
      await queryClient.invalidateQueries({ queryKey: ["technical-groups-select"] });
      toast.success("Technical Group created successfully.");
      navigate("/technical-groups");
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || "Failed to create technical group.";
      toast.error(msg);
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.code.trim()) {
      toast.error("Technical group code is required.");
      return;
    }
    if (!form.name.trim()) {
      toast.error("Technical group name is required.");
      return;
    }

    createMutation.mutate({
      ...form,
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
    });
  };

  return (
    <MainLayout pathName={{ "technical-groups": "Technical Groups", create: "Create" }}>
      <div className="max-w-2xl mx-auto w-full pb-12">
        <form onSubmit={handleSubmit}>
          <Card className="border shadow-xs">
            <CardHeader className="border-b bg-muted/10 pb-4">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                  <FolderPlus className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-xl font-bold">Create Technical Group</CardTitle>
                  <CardDescription className="text-xs">
                    Define a new core technology track or development specialization.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 pt-5">
              <div className="space-y-1.5">
                <Label htmlFor="code" className="font-semibold text-xs">
                  Group Code <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="code"
                  placeholder="e.g. AI_ML, MOBILE, CLOUD, CYBERSECURITY"
                  value={form.code}
                  onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                  required
                />
                <p className="text-[11px] text-muted-foreground">
                  Short uppercase identifier used across topics and training programs.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="name" className="font-semibold text-xs">
                  Group Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="name"
                  placeholder="e.g. Artificial Intelligence & Machine Learning"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  required
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <Switch
                  id="isActive"
                  checked={form.isActive ?? true}
                  onCheckedChange={(checked) => setForm((p) => ({ ...p, isActive: checked }))}
                />
                <Label htmlFor="isActive" className="text-xs font-semibold cursor-pointer">
                  Active (Available for curriculum assignment)
                </Label>
              </div>
            </CardContent>

            <CardFooter className="flex justify-end gap-3 border-t bg-muted/5 py-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate("/technical-groups")}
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
                    Save Group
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
