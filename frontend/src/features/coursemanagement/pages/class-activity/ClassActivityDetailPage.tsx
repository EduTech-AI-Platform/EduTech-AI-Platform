import { formatClassActivityAction } from "../../utils/class-activity.utils";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { Loader2, Pencil } from "lucide-react";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { PermissionGate } from "@/shared/components/PermissionGate";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { classActivityApi, classActivityQueryKeys } from "../../api/class-activity.api";

export function ClassActivityDetailPage() {
  const { id } = useParams<{ id: string }>();
  const commentId = Number(id);
  const validId = /^\d+$/.test(id ?? "") && Number.isSafeInteger(commentId) && commentId > 0;
  const query = useQuery({ queryKey: classActivityQueryKeys.detail(commentId), queryFn: () => classActivityApi.getById(String(commentId)), enabled: validId, retry: false });
  const item = !query.isError ? query.data : undefined;
  return <MainLayout pathName={{ "class-activities": "Class Activities", detail: "Detail" }}>
    <div className="mx-auto w-full max-w-3xl space-y-4 pb-8">
      <div className="flex flex-wrap justify-between gap-3">
        <Button variant="outline" asChild><Link to="/class-activities">Back to Class Activities</Link></Button>
        {validId && item?.type === "COMMENT" && <PermissionGate permission="CLASS_ACTIVITY_UPDATE"><Button asChild><Link to={`/class-activities/${item.id}/edit`}><Pencil aria-hidden="true" className="h-4 w-4" /> Edit comment</Link></Button></PermissionGate>}
      </div>
      {!validId ? <p role="alert">Invalid Activity ID.</p> : query.isPending ? <p role="status" className="flex items-center gap-2 p-6"><Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" /> Loading activity...</p>
        : query.isError ? <div className="space-y-3 rounded-md border p-6"><p role="alert" className="text-destructive">{extractApiErrorMessage(query.error, "Failed to load activity.")}</p><Button type="button" variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>Retry activity</Button></div>
          : item && <Card>
            <CardHeader className="border-b"><CardTitle><h1>Class Activity #{item.id}</h1></CardTitle></CardHeader>
            <CardContent className="space-y-5 pt-5">
              <dl className="grid gap-4 sm:grid-cols-2">
                <div><dt className="text-sm text-muted-foreground">Class</dt><dd className="[overflow-wrap:anywhere]"><PermissionGate permission="TRAINING_CLASS_READ" fallback={item.trainingClassCode || `Class #${item.trainingClassId}`}><Link className="text-primary underline" to={`/classes/${item.trainingClassId}/detail?tab=activities`}>{item.trainingClassCode || `Class #${item.trainingClassId}`}</Link></PermissionGate></dd></div>
                <div><dt className="text-sm text-muted-foreground">Type</dt><dd>{item.type}</dd></div>
                <div><dt className="text-sm text-muted-foreground">Performed By</dt><dd className="[overflow-wrap:anywhere]">{item.actorDisplayName}</dd></div>
                <div><dt className="text-sm text-muted-foreground">Created At</dt><dd>{dayjs(item.createdAt).format("DD-MMM-YYYY HH:mm:ss")}</dd></div>
                <div><dt className="text-sm text-muted-foreground">Updated At</dt><dd>{item.updatedAt ? dayjs(item.updatedAt).format("DD-MMM-YYYY HH:mm:ss") : "—"}</dd></div>
              </dl>
              {item.action && <p>Action: {formatClassActivityAction(item.action)}</p>}
              {item.reason && <p className="whitespace-pre-wrap">Reason: {item.reason}</p>}
              <div><h2 className="mb-2 font-medium">Content</h2><p className="whitespace-pre-wrap rounded-md border bg-muted/20 p-4 text-sm [overflow-wrap:anywhere]">{item.content}</p></div>
            </CardContent>
          </Card>}
    </div>
  </MainLayout>;
}
