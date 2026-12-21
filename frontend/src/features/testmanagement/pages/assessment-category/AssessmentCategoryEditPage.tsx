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
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Save } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";

const initialFormState: AssessmentCategoryDTO = {
    name: "",
    description: "",
    isActive: true,
};

function getErrorMessage(error: any, fallback: string): string {
    return error?.response?.data?.message || fallback;
}

export function AssessmentCategoryEditPage() {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { id } = useParams<{ id: string }>();

    const [form, setForm] = useState<AssessmentCategoryDTO>(initialFormState);

    const assessmentCategoryQuery = useQuery({
        queryKey: ["assessmentCategory", "detail", id],
        queryFn: () => assessmentCategoryApi.getById(id as string),
        enabled: !!id,
    });

    useEffect(() => {
        if (!assessmentCategoryQuery.data) {
            return;
        }

        setForm({
            name: assessmentCategoryQuery.data.name || "",
            description: assessmentCategoryQuery.data.description || "",
            isActive: assessmentCategoryQuery.data.isActive ?? true,
        });
    }, [assessmentCategoryQuery.data]);

    const updateMutation = useMutation({
        mutationFn: (payload: AssessmentCategoryDTO) => assessmentCategoryApi.update(id as string, payload),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["assessmentCategory"] }),
                queryClient.invalidateQueries({ queryKey: ["assessmentCategory", "detail", id] }),
            ]);
            toast.success("AssessmentCategory updated successfully.");
            navigate("/assessment-categories");
        },
        onError: (error: any) => {
            toast.error(getErrorMessage(error, "Update assessmentCategory failed."));
        },
    });

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!id) {
            toast.error("AssessmentCategory id is missing.");
            return;
        }

        const name = form.name?.trim();

        if (!name) {
            toast.error("Name is required.");
            return;
        }

        updateMutation.mutate({
            ...assessmentCategoryQuery.data,
            ...form,
            name,
            description: form.description?.trim() || "",
            isActive: form.isActive ?? true,
        });
    };

    if (!id) {
        return (
            <MainLayout pathName={{ assessmentCategorys: "AssessmentCategory", edit: "Edit" }}>
                <Card className="w-full">
                    <CardHeader>
                        <CardTitle>Missing AssessmentCategory Id</CardTitle>
                        <CardDescription>The edit page could not determine which assessmentCategory to update.</CardDescription>
                    </CardHeader>
                    <CardFooter>
                        <Button variant="outline" onClick={() => navigate("/assessment-categories")}>
                            <ArrowLeft className="h-4 w-4" />
                            Back
                        </Button>
                    </CardFooter>
                </Card>
            </MainLayout>
        );
    }

    return (
        <MainLayout pathName={{ assessmentCategorys: "AssessmentCategory", edit: "Edit" }}>
            <Card className="max-w-3xl">
                <CardHeader>
                    <CardTitle>Edit AssessmentCategory</CardTitle>
                    <CardDescription>Update information for assessmentCategory #{id}.</CardDescription>
                </CardHeader>

                {assessmentCategoryQuery.isLoading ? (
                    <CardContent>
                        <p className="text-sm text-muted-foreground">Loading assessmentCategory data...</p>
                    </CardContent>
                ) : assessmentCategoryQuery.isError ? (
                    <CardContent>
                        <p className="text-sm text-destructive">
                            {getErrorMessage(assessmentCategoryQuery.error, "Unable to load assessmentCategory details.")}
                        </p>
                    </CardContent>
                ) : (
                    <CardContent>
                        <form className="grid gap-5" onSubmit={handleSubmit}>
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
                                    placeholder="Enter assessmentCategory name"
                                    autoFocus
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
                                    placeholder="AssessmentCategory description"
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
                                    disabled={updateMutation.isPending}
                                >
                                    <ArrowLeft className="h-4 w-4" />
                                    Back
                                </Button>
                                <Button type="submit" disabled={updateMutation.isPending}>
                                    <Save className="h-4 w-4" />
                                    {updateMutation.isPending ? "Saving..." : "Save changes"}
                                </Button>
                            </CardFooter>
                        </form>
                    </CardContent>
                )}
            </Card>
        </MainLayout>
    );
}
