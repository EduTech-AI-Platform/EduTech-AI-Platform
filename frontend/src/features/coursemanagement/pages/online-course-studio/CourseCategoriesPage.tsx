import { Unauthorized } from "@/app/pages/error/Unauthorized";
import { onlineCourseApi } from "@/features/coursemanagement/api/online-course.api";
import type { CourseCategory } from "@/features/coursemanagement/types/online-course.types";
import { Button } from "@/shared/components/ui/button";
import { ConfirmDialog } from "@/shared/components/ui/confirmdialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { usePermissions } from "@/shared/hooks/usePermissions";
import { getApiErrorMessage } from "@/shared/utils/api-error.utils";
import { ADMIN_ROLE, normalizeRole } from "@/shared/utils/rbac.utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, FolderPlus, Search, Trash2 } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";

const CATEGORIES_QUERY_KEY = ["studio-course-categories"] as const;

export default function CourseCategoriesPage() {
  const { activeRole } = usePermissions();
  const isAdmin = normalizeRole(activeRole) === ADMIN_ROLE;

  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [pendingDelete, setPendingDelete] = useState<CourseCategory | null>(null);

  const categoriesQuery = useQuery({
    queryKey: CATEGORIES_QUERY_KEY,
    queryFn: () => onlineCourseApi.getCategories(),
    enabled: isAdmin,
  });

  const createMutation = useMutation({
    mutationFn: (categoryName: string) =>
      onlineCourseApi.createCategory(categoryName),
    onSuccess: (created) => {
      setName("");
      queryClient.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEY });
      toast.success(`Created category "${created.name}".`);
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Failed to create category."));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (categoryId: string) =>
      onlineCourseApi.deleteCategory(categoryId),
    onSuccess: () => {
      setPendingDelete(null);
      queryClient.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEY });
      toast.success("Category deleted.");
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Failed to delete category."));
    },
  });

  const categories = categoriesQuery.data;

  const visibleCategories = useMemo(() => {
    const list = categories ?? [];
    const q = search.trim().toLowerCase();
    const filtered = q
      ? list.filter((c) => c.name.toLowerCase().includes(q))
      : list;
    return [...filtered].sort((a, b) =>
      sortOrder === "asc"
        ? a.name.localeCompare(b.name)
        : b.name.localeCompare(a.name),
    );
  }, [categories, search, sortOrder]);

  if (!isAdmin) {
    return <Unauthorized />;
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Category name is required.");
      return;
    }
    createMutation.mutate(trimmed);
  };

  const categoryList = categories ?? [];

  return (
    <div className="space-y-6 p-6">
      <Card>
        <CardHeader>
          <CardTitle>Course Categories</CardTitle>
          <CardDescription>
            Create and manage categories for online courses.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <form onSubmit={handleSubmit} className="flex flex-wrap gap-2">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="New category name (e.g. Backend & Cloud)"
                maxLength={100}
                className="w-72"
                disabled={createMutation.isPending}
              />
              <Button type="submit" disabled={createMutation.isPending}>
                <FolderPlus className="mr-2 h-4 w-4" />
                {createMutation.isPending ? "Creating..." : "Add Category"}
              </Button>
            </form>

            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by name..."
                className="w-56 pl-8"
              />
            </div>
          </div>

          {categoriesQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading categories...</p>
          ) : categoriesQuery.isError ? (
            <p className="text-sm text-destructive">
              {getApiErrorMessage(
                categoriesQuery.error,
                "Failed to load categories.",
              )}
            </p>
          ) : visibleCategories.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {categoryList.length === 0
                ? "No categories found yet."
                : "No categories match your filter."}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>
                    <button
                      type="button"
                      onClick={() =>
                        setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))
                      }
                      className="inline-flex items-center gap-1.5 font-medium hover:text-foreground cursor-pointer"
                    >
                      Name
                      {sortOrder === "asc" ? (
                        <ArrowUp className="h-3.5 w-3.5" />
                      ) : (
                        <ArrowDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </TableHead>
                  <TableHead className="w-24 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleCategories.map((cat) => (
                  <TableRow key={cat.id}>
                    <TableCell className="font-medium">{cat.name}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete ${cat.name}`}
                        disabled={deleteMutation.isPending}
                        onClick={() => setPendingDelete(cat)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete category?"
        description={
          pendingDelete
            ? `Are you sure you want to delete "${pendingDelete.name}"? This cannot be undone.`
            : undefined
        }
        confirmLabel="Delete"
        loading={deleteMutation.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            deleteMutation.mutate(pendingDelete.id);
          }
        }}
      />
    </div>
  );
}
