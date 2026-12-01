 import { useState, useEffect, type FormEvent } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Save, Loader2, FolderPen } from "lucide-react";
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
import type { TechnicalGroupRequestDTO, TechnicalGroupDetailDTO } from "../../types/technical-group.types";

export function TechnicalGroupEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<TechnicalGroupRequestDTO>({
    code: "",
    name: "",
    isActive: true,
  });

  const { data: item, isLoading } = useQuery<TechnicalGroupDetailDTO>({
    queryKey: ["technical-group-edit", id],
    queryFn: () => technicalGroupApi.getByIdWithFallback(id as string),
    enabled: !!id,
  });

  useEffect(() => {
    if (item) {
      setForm({
        id: item.id,
        code: item.code,
        name: item.name,
        isActive: item.isActive ?? true,
      });
    }
  }, [item]);

  const updateMutation = useMutation({
    mutationFn: (payload: TechnicalGroupRequestDTO) =>
      technicalGroupApi.updateTechnicalGroup(id as string, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["technical-groups-list"] });
      await queryClient.invalidateQueries({ queryKey: ["technical-groups-select"] });
      await queryClient.invalidateQueries({ queryKey: ["technical-group-edit", id] });
      toast.success("Technical Group updated successfully.");
      navigate("/technical-groups");
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || "Failed to update technical group.";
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

    updateMutation.mutate({
      ...form,
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
    });
  };

  if (!id) {
    return (
      <MainLayout pathName={{ "technical-groups": "Technical Groups", edit: "Edit" }}>
        <div className="max-w-xl mx-auto mt-8 text-center">
          <p className="text-muted-foreground">Missing Technical Group ID</p>
          <Button variant="outline" className="mt-4" onClick={() => navigate("/technical-groups")}>
            <ArrowLeft className="h-4 w-4 mr-2" /> Back to Technical Groups
          </Button>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout pathName={{ "technical-groups": "Technical Groups", edit: `Edit ${form.code || "Group"}` }}>
      <div className="max-w-2xl mx-auto w-full pb-12">
        {isLoading ? (
          <div className="h-48 flex items-center justify-center text-muted-foreground gap-2">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>Loading technical group data...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <Card className="border shadow-xs">
              <CardHeader className="border-b bg-muted/10 pb-4">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                    <FolderPen className="h-4 w-4" />
                  </div>
                  <div>
                    <CardTitle className="text-xl font-bold">Edit Technical Group: {form.code}</CardTitle>
                    <CardDescription className="text-xs">
                      Update technical group code, title, and availability status.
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
                    value={form.code}
                    onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="name" className="font-semibold text-xs">
                    Group Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="name"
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
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      Save Changes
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
