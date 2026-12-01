import { assessmentCategoryApi } from "@/features/testmanagement/api";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import { Textarea } from "@/shared/components/ui/textarea";
import type { AssessmentCategoryDTO } from "@/features/testmanagement/types";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Save } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

const initialFormState: AssessmentCategoryDTO = {
    name: "",
    description: "",
    isActive: true,
};

function getErrorMessage(error: any, fallback: string): string {
    return error?.response?.data?.message || fallback;
}

export function AssessmentCategoryCreatePage() {
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const [form, setForm] = useState<AssessmentCategoryDTO>(initialFormState);

    const createMutation = useMutation({
        mutationFn: (payload: AssessmentCategoryDTO) => assessmentCategoryApi.create(payload),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ["assessmentCategory"] });
            toast.success("AssessmentCategory created successfully.");
            navigate("/assessment-categories");
        },
        onError: (error: any) => {
            toast.error(getErrorMessage(error, "Create assessmentCategory failed."));
        },
    });

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const name = form.name?.trim();

        if (!name) {
            toast.error("Name is required.");
            return;
        }

        createMutation.mutate({
            ...form,
            name,
            description: form.description?.trim() || "",
            isActive: form.isActive ?? true,
        });
    };

    return (
        <MainLayout pathName={{ assessmentCategorys: "AssessmentCategory", create: "Create" }}>
            <Card className="w-full">
                <CardHeader>
                    <CardTitle>Create assessment category</CardTitle>
                    <CardDescription>Use this custom page to create a new assessment category record.</CardDescription>
                </CardHeader>

                <CardContent>
                    <form className="grid gap-5" onSubmit={handleSubmit}>
                        <div className="grid gap-2">
                            <Label htmlFor="assessmentCategory-code">Code</Label>
                            <Input
                                id="assessmentCategory-code"
                                value={form.code ?? ""}
                                onChange={(event) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        code: event.target.value,
                                    }))
                                }
                                placeholder="Enter code"
                                autoFocus
                            />
                        </div>
                        
                        <div className="grid gap-2">
                            <Label htmlFor="assessmentCategory-name">Name</Label>
                            <Input
                                id="assessmentCategory-name"
                                value={form.name ?? ""}
                                onChange={(event) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        name: event.target.value,
                                    }))
                                }
                                placeholder="Enter name"
                            />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="assessmentCategory-description">Description</Label>
                            <Textarea
                                id="assessmentCategory-description"
                                value={form.description ?? ""}
                                onChange={(event) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        description: event.target.value,
                                    }))
                                }
                                rows={5}
                                placeholder="Enter assessment category description"
                            />
                        </div>

                        <div className="flex items-center gap-3">
                            <Switch
                                id="assessmentCategory-active"
                                checked={form.isActive ?? true}
                                onCheckedChange={(checked) =>
                                    setForm((prev) => ({
                                        ...prev,
                                        isActive: checked,
                                    }))
                                }
                            />
                            <Label htmlFor="assessmentCategory-active">Active</Label>
                        </div>

                        <CardFooter className="px-0 pt-2 flex justify-end gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => navigate("/assessment-categories")}
                                disabled={createMutation.isPending}
                            >
                                <ArrowLeft className="h-4 w-4" />
                                Back
                            </Button>
                            <Button type="submit" disabled={createMutation.isPending}>
                                <Save className="h-4 w-4" />
                                {createMutation.isPending ? "Saving..." : "Save"}
                            </Button>
                        </CardFooter>
                    </form>
                </CardContent>
            </Card>
        </MainLayout>
    );
}
