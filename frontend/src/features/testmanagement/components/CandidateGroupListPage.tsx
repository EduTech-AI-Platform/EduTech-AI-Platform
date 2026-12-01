import { candidateGroupApi } from "@/features/testmanagement/api/candidateGroup.api";
import { CreateCandidateGroupDialog } from "@/features/testmanagement/components/CreateCandidateGroupDialog";
import type { GroupPhase } from "@/features/testmanagement/types/candidateGroup";
import { getAssessmentErrorMessage } from "@/features/testmanagement/utils/assessment.utils";
import {
  filterGroups,
  formatSlot,
  PHASE_LABEL,
} from "@/features/testmanagement/utils/candidateGroup.utils";
import { MainLayout } from "@/shared/components/layout/MainLayout";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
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
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

const PHASE_VARIANT = {
  UPCOMING: "secondary",
  ONGOING: "default",
  ENDED: "outline",
} as const;

export default function CandidateGroupListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const [search, setSearch] = useState("");
  const [phase, setPhase] = useState<GroupPhase | "ALL">("ALL");
  const [creating, setCreating] = useState(false);

  const groupsQuery = useQuery({
    queryKey: ["candidate-groups"],
    queryFn: candidateGroupApi.getAll,
  });
  const rows = useMemo(
    () => filterGroups(groupsQuery.data ?? [], search, phase),
    [groupsQuery.data, search, phase],
  );

  return (
    <MainLayout pathName={{ "candidate-groups": "Nhóm thí sinh" }}>
      <div className="flex min-h-0 flex-1 flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Nhóm thí sinh
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Mỗi nhóm là một đợt thi với một bài thi và một khung giờ cố định.
            </p>
          </div>
          {hasPermission("ASSESSMENT_CREATE") && (
            <Button onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" /> Tạo nhóm
            </Button>
          )}
        </div>

        <Card className="flex min-h-0 flex-1 flex-col">
          <CardHeader className="gap-4 border-b">
            <div>
              <CardTitle>Danh sách nhóm</CardTitle>
              <CardDescription>
                {groupsQuery.data
                  ? groupsQuery.data.length + " nhóm"
                  : "Đang tải..."}
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-3">
              <div className="relative w-full max-w-md flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Tìm theo tên nhóm hoặc bài thi..."
                  aria-label="Tìm nhóm"
                  className="pl-9"
                />
              </div>
              <select
                value={phase}
                onChange={(event) =>
                  setPhase(event.target.value as GroupPhase | "ALL")
                }
                aria-label="Lọc theo trạng thái"
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="UPCOMING">{PHASE_LABEL.UPCOMING}</option>
                <option value="ONGOING">{PHASE_LABEL.ONGOING}</option>
                <option value="ENDED">{PHASE_LABEL.ENDED}</option>
              </select>
            </div>
          </CardHeader>

          <CardContent className="flex min-h-0 flex-1 flex-col p-0">
            {groupsQuery.isLoading ? (
              <p className="p-6 text-sm text-muted-foreground">
                Đang tải danh sách nhóm...
              </p>
            ) : groupsQuery.isError ? (
              <div className="space-y-3 p-6">
                <p className="text-sm text-destructive">
                  {getAssessmentErrorMessage(
                    groupsQuery.error,
                    "Không tải được danh sách nhóm.",
                  )}
                </p>
                <Button variant="outline" onClick={() => groupsQuery.refetch()}>
                  Thử lại
                </Button>
              </div>
            ) : rows.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                {groupsQuery.data?.length
                  ? "Không có nhóm phù hợp."
                  : 'Chưa có nhóm nào. Bấm "Tạo nhóm" để bắt đầu.'}
              </p>
            ) : (
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead className="min-w-64 pl-5">Tên nhóm</TableHead>
                    <TableHead>Bài thi</TableHead>
                    <TableHead>Thời gian thi</TableHead>
                    <TableHead className="text-center">Thí sinh</TableHead>
                    <TableHead className="text-center">Đã nộp</TableHead>
                    <TableHead className="text-center">Điểm TB</TableHead>
                    <TableHead className="pr-5">Trạng thái</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((group) => (
                    <TableRow key={group.id}>
                      <TableCell className="pl-5">
                        <button
                          type="button"
                          onClick={() =>
                            navigate("/candidate-groups/" + group.id)
                          }
                          className="text-left font-medium hover:text-primary hover:underline"
                        >
                          {group.name}
                        </button>
                      </TableCell>
                      <TableCell>{group.assessmentTitle}</TableCell>
                      <TableCell className="text-sm">
                        {formatSlot(group.startsAt, group.endsAt)}
                      </TableCell>
                      <TableCell className="text-center text-muted-foreground">
                        —
                      </TableCell>
                      <TableCell className="text-center text-muted-foreground">
                        —
                      </TableCell>
                      <TableCell className="text-center text-muted-foreground">
                        —
                      </TableCell>
                      <TableCell className="pr-5">
                        <Badge variant={PHASE_VARIANT[group.phase]}>
                          {PHASE_LABEL[group.phase]}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <CreateCandidateGroupDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={async (group) => {
          setCreating(false);
          toast.success("Đã tạo nhóm " + group.name);
          await queryClient.invalidateQueries({
            queryKey: ["candidate-groups"],
          });
          navigate("/candidate-groups/" + group.id);
        }}
      />
    </MainLayout>
  );
}
