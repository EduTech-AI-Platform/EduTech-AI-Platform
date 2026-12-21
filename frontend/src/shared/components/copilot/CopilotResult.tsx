import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import type { CopilotQueryResult } from "./copilot.types";

export function CopilotResult({ result }: { result: CopilotQueryResult }) {
  const { rows, columns, format, title, scoped, truncated } = result;
  const ranking = format === "RANKING";
  return (
    <section aria-label={title} className="overflow-hidden rounded-xl border bg-card text-card-foreground">
      <div className="px-3 py-2.5">
        <h3 className="text-sm font-semibold">{title}</h3>
        {scoped && <p className="text-xs text-muted-foreground">Trong phạm vi phòng ban bạn được xem</p>}
      </div>
      {rows.length === 0 ? (
        <p className="border-t px-3 py-3 text-sm text-muted-foreground">Không tìm thấy kết quả phù hợp.</p>
      ) : format === "METRIC" ? (
        <p className="flex items-baseline gap-2 px-3 pb-3">
          <strong className="text-3xl font-semibold tracking-tight tabular-nums">
            {Number(rows[0][0]).toLocaleString("vi-VN")}
          </strong>
          <span className="text-sm text-muted-foreground">{columns[0]}</span>
        </p>
      ) : (
        <Table aria-label={title} className="border-t text-xs">
          <TableHeader className="bg-muted/50">
            <TableRow>
              {columns.map((label, i) => <TableHead key={i} scope="col"
                className="h-8 px-3 whitespace-normal text-muted-foreground">{label}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((cells, i) => (
              <TableRow key={i} className={ranking && cells.at(-1) === rows[0].at(-1) ? "bg-primary/5 font-semibold" : ""}>
                {cells.map((value, j) => <TableCell key={j}
                  className="min-w-20 px-3 py-2.5 whitespace-normal wrap-anywhere tabular-nums">{value || "—"}</TableCell>)}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {truncated && <p className="border-t px-3 py-2 text-xs text-muted-foreground">
        {ranking ? "Hiển thị nhóm dẫn đầu." : "Kết quả giới hạn. Hãy thu hẹp tìm kiếm nếu cần."}
      </p>}
    </section>
  );
}
