import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Button } from "@/shared/components/ui/button";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { classActivityApi, classActivityQueryKeys } from "../../api/class-activity.api";
import { ClassActivityForm } from "../../components/ClassActivityForm";

export function ClassActivityEditPage() {
  const { id } = useParams<{ id: string }>();
  const commentId = Number(id);
  const validId = /^\d+$/.test(id ?? "") && Number.isSafeInteger(commentId) && commentId > 0;
  const query = useQuery({ queryKey: classActivityQueryKeys.detail(commentId), queryFn: () => classActivityApi.getById(String(commentId)), enabled: validId, retry: false });
  return <MainLayout pathName={{ "class-activities": "Class Activities", edit: "Edit" }}>
    <div className="mx-auto w-full max-w-2xl space-y-4 pb-8">
      {!validId ? <p role="alert">Invalid Comment ID.</p> : query.isPending ? <p role="status" className="flex items-center gap-2 p-6"><Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" /> Loading comment...</p>
        : query.isError ? <div className="space-y-3 rounded-md border p-6"><p role="alert" className="text-destructive">{extractApiErrorMessage(query.error, "Failed to load comment.")}</p><Button type="button" variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>Retry comment</Button></div>
          : query.data.type === "COMMENT" ? <ClassActivityForm key={query.data.id} item={query.data} /> : <p role="alert">History activities are read-only.</p>}
      {(!validId || query.isError) && <Button variant="outline" asChild><Link to="/class-activities">Back to Class Activities</Link></Button>}
    </div>
  </MainLayout>;
}
