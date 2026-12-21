import { useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import {
  listAdminSkillMappings,
  reviewAdminSkillMapping,
  triggerAdminMappingSuggestions,
} from "../api/learningAssistant.api";
import "../styles/learning-assistant.css";

export default function AdminSkillMappingPage() {
  const queryClient = useQueryClient();
  const captionId = useId();
  const [statusFilter, setStatusFilter] = useState<string>("PENDING");
  const [sourceFilter, setSourceFilter] = useState<string>("");
  const [overrideIds, setOverrideIds] = useState<Record<string, string>>({});

  const mappingsQuery = useQuery({
    queryKey: ["admin-skill-mappings", statusFilter, sourceFilter],
    queryFn: () =>
      listAdminSkillMappings({
        status: statusFilter || undefined,
        sourceSystem: sourceFilter || undefined,
      }),
  });

  const suggestMutation = useMutation({
    mutationFn: () => triggerAdminMappingSuggestions(20),
    onSuccess: (res) => {
      toast.success(`Đã đề xuất AI cho ${res.updatedCount} mapping.`);
      void queryClient.invalidateQueries({ queryKey: ["admin-skill-mappings"] });
    },
    onError: () => {
      toast.error("Không thể chạy AI đề xuất mapping.");
    },
  });

  const reviewMutation = useMutation({
    mutationFn: (vars: { id: string; decision: "APPROVE" | "REJECT"; overrideSkillId?: number }) =>
      reviewAdminSkillMapping(vars.id, vars.decision, vars.overrideSkillId),
    onSuccess: () => {
      toast.success("Đã cập nhật trạng thái mapping.");
      void queryClient.invalidateQueries({ queryKey: ["admin-skill-mappings"] });
    },
    onError: () => {
      toast.error("Không thể duyệt mapping (kiểm tra lại Skill ID).");
    },
  });

  const rows = mappingsQuery.data ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Duyệt Skill Mapping</h1>
          <p className="text-sm text-muted-foreground">
            Pipeline chỉ sử dụng các mapping đã duyệt (APPROVED). AI chỉ đề xuất trước khi Admin xác nhận.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={suggestMutation.isPending}
          onClick={() => suggestMutation.mutate()}
        >
          <Sparkles className="mr-2 size-4" />
          Chạy AI đề xuất mapping
        </Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <label className="flex items-center gap-2 text-sm">
          <span>Trạng thái:</span>
          <select
            aria-label="Lọc trạng thái"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border px-2 py-1.5 text-sm"
          >
            <option value="">Tất cả</option>
            <option value="PENDING">PENDING</option>
            <option value="APPROVED">APPROVED</option>
            <option value="REJECTED">REJECTED</option>
          </select>
        </label>

        <label className="flex items-center gap-2 text-sm">
          <span>Nguồn:</span>
          <select
            aria-label="Lọc nguồn"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="rounded-md border px-2 py-1.5 text-sm"
          >
            <option value="">Tất cả</option>
            <option value="ASSESSMENT_TAG">ASSESSMENT_TAG</option>
            <option value="COURSE_SKILL">COURSE_SKILL</option>
            <option value="USER_ALIAS">USER_ALIAS</option>
          </select>
        </label>
      </div>

      <div tabIndex={0} role="region" aria-labelledby={captionId} className="la-table-wrapper">
        <table className="la-table">
          <caption id={captionId} className="sr-only">
            Danh sách ánh xạ kỹ năng chờ duyệt
          </caption>
          <thead>
            <tr>
              <th scope="col">Nhãn gốc</th>
              <th scope="col">Nguồn</th>
              <th scope="col">Tần suất</th>
              <th scope="col">Trạng thái</th>
              <th scope="col">Đề xuất / Skill chuẩn</th>
              <th scope="col">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {mappingsQuery.isLoading ? (
              <tr>
                <td colSpan={6}>Đang tải danh sách mapping…</td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6}>Không có mapping nào khớp bộ lọc.</td>
              </tr>
            ) : (
              rows.map((row) => {
                const rawOverride = overrideIds[row.id] ?? "";
                const parsedOverride = rawOverride.trim() ? Number(rawOverride.trim()) : undefined;
                return (
                  <tr key={row.id}>
                    <th scope="row">{row.rawLabel}</th>
                    <td data-label="Nguồn">{row.sourceSystem}</td>
                    <td data-label="Tần suất">{row.occurrenceCount}</td>
                    <td data-label="Trạng thái">
                      <Badge
                        variant={
                          row.status === "APPROVED"
                            ? "default"
                            : row.status === "REJECTED"
                              ? "destructive"
                              : "secondary"
                        }
                      >
                        {row.status}
                      </Badge>
                    </td>
                    <td data-label="Đề xuất / Skill chuẩn">
                      {row.canonicalSkillName ? (
                        <span>
                          {row.canonicalSkillName} (#{row.canonicalSkillId})
                        </span>
                      ) : row.suggestedSkillId ? (
                        <div className="space-y-0.5 text-xs">
                          <div className="font-medium">
                            AI gợi ý Skill #{row.suggestedSkillId} (
                            {Math.round((row.confidence ?? 0) * 100)}%)
                          </div>
                          {row.rationale && (
                            <div className="text-muted-foreground">{row.rationale}</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">Chưa có đề xuất</span>
                      )}
                    </td>
                    <td data-label="Thao tác">
                      {row.status === "PENDING" ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <Input
                            type="number"
                            min={1}
                            placeholder="Skill ID"
                            aria-label={`Skill ID thay thế cho ${row.rawLabel}`}
                            value={rawOverride}
                            onChange={(e) =>
                              setOverrideIds((prev) => ({ ...prev, [row.id]: e.target.value }))
                            }
                            className="h-8 w-24"
                          />
                          <Button
                            type="button"
                            size="sm"
                            disabled={
                              reviewMutation.isPending ||
                              (!parsedOverride && !row.suggestedSkillId)
                            }
                            onClick={() =>
                              reviewMutation.mutate({
                                id: row.id,
                                decision: "APPROVE",
                                overrideSkillId: parsedOverride,
                              })
                            }
                          >
                            Duyệt
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={reviewMutation.isPending}
                            onClick={() =>
                              reviewMutation.mutate({ id: row.id, decision: "REJECT" })
                            }
                          >
                            Từ chối
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">{row.matchMethod ?? "—"}</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
