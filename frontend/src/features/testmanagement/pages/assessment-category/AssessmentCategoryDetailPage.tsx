import { assessmentCategoryApi } from "@/features/testmanagement/api";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { PermissionGate } from "@/shared/components/PermissionGate";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/shared/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, PenSquare } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";

function getErrorMessage(error: any, fallback: string): string {
    return error?.response?.data?.message || fallback;
}

function formatDate(value?: string): string {
    if (!value) {
        return "-";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return value;
    }

    return date.toLocaleString();
}

export function AssessmentCategoryDetailPage() {
    const navigate = useNavigate();
    const { id } = useParams<{ id: string }>();

    const assessmentCategoryQuery = useQuery({
        queryKey: ["assessmentCategory", "detail", id],
        queryFn: () => assessmentCategoryApi.getById(id as string),
        enabled: !!id,
    });

    if (!id) {
        return (
            <MainLayout pathName={{ assessmentCategorys: "AssessmentCategory", detail: "Detail" }}>
                <Card className="max-w-3xl">
                    <CardHeader>
                        <CardTitle>Missing AssessmentCategory Id</CardTitle>
                        <CardDescription>The detail page could not determine which assessmentCategory to display.</CardDescription>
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
        <MainLayout pathName={{ assessmentCategorys: "AssessmentCategory", detail: "Detail" }}>
            <Card className="w-full">
                <CardHeader>
                    <CardTitle>AssessmentCategory Detail</CardTitle>
                    <CardDescription>Detailed information for assessmentCategory #{id}.</CardDescription>
                </CardHeader>

                {assessmentCategoryQuery.isLoading ? (
                    <CardContent>
                        <p className="text-sm text-muted-foreground">Loading assessmentCategory detail...</p>
                    </CardContent>
                ) : assessmentCategoryQuery.isError ? (
                    <CardContent>
                        <p className="text-sm text-destructive">
                            {getErrorMessage(assessmentCategoryQuery.error, "Unable to load assessmentCategory detail.")}
                        </p>
                    </CardContent>
                ) : (
                    <CardContent className="grid gap-4 text-sm">
                        <div className="grid gap-1">
                            <span className="font-medium text-muted-foreground">Name</span>
                            <span className="text-base font-semibold">{assessmentCategoryQuery.data?.name || "-"}</span>
                        </div>

                        <div className="grid gap-1">
                            <span className="font-medium text-muted-foreground">Description</span>
                            <p className="leading-6">{assessmentCategoryQuery.data?.description || "-"}</p>
                        </div>

                        <div className="grid gap-1">
                            <span className="font-medium text-muted-foreground">Status</span>
                            <div>
                                <Badge variant={assessmentCategoryQuery.data?.isActive ? "default" : "secondary"}>
                                    {assessmentCategoryQuery.data?.isActive ? "Active" : "Inactive"}
                                </Badge>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div className="grid gap-1">
                                <span className="font-medium text-muted-foreground">Created At</span>
                                <span>{formatDate(assessmentCategoryQuery.data?.createdAt)}</span>
                            </div>
                            <div className="grid gap-1">
                                <span className="font-medium text-muted-foreground">Updated At</span>
                                <span>{formatDate(assessmentCategoryQuery.data?.updatedAt)}</span>
                            </div>
                        </div>
                    </CardContent>
                )}

                <CardFooter className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => navigate("/assessment-categories")}>
                        <ArrowLeft className="h-4 w-4" />
                        Back
                    </Button>
                    <PermissionGate permission="BOOK_UPDATE">
                        <Button asChild>
                            <Link to={`/assessment-categories/${id}/edit`}>
                                <PenSquare className="h-4 w-4" />
                                Edit
                            </Link>
                        </Button>
                    </PermissionGate>
                </CardFooter>
            </Card>
        </MainLayout>
    );
}
