import { Shield, ArrowRight } from "lucide-react";
import type { AuditDTO } from "@/features/usermanagement/types";

interface AuditExpandedRowProps {
  audit: AuditDTO;
}

const formatJsonOrText = (raw?: string | null) => {
  if (!raw || !raw.trim()) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return raw;
  }
};

export function AuditExpandedRow({ audit }: AuditExpandedRowProps) {
  const formattedBefore = formatJsonOrText(audit.beforeState);
  const formattedAfter = formatJsonOrText(audit.afterState);

  return (
    <div className="p-4 bg-muted/20 border-t space-y-4 text-sm">
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className="font-semibold text-foreground flex items-center gap-1.5">
          <Shield className="w-3.5 h-3.5 text-primary" />
          Module: <span className="px-2 py-0.5 rounded bg-primary/10 text-primary font-mono">{audit.module || "SYSTEM"}</span>
        </span>
        <span className="text-muted-foreground">•</span>
        <span>
          Action: <span className="font-mono font-medium text-foreground">{audit.action || "N/A"}</span>
        </span>
        <span className="text-muted-foreground">•</span>
        <span>
          Target: <span className="font-medium text-foreground">{audit.object || "N/A"}</span>
        </span>
        <span className="text-muted-foreground">•</span>
        <span>
          IP: <span className="font-mono text-muted-foreground">{audit.ipAddress || "UNKNOWN"}</span>
        </span>
      </div>

      {audit.description && (
        <div className="text-xs text-muted-foreground bg-background border rounded-md p-3">
          <span className="font-medium text-foreground">Description: </span>
          <span>{audit.description}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="border rounded-md bg-background overflow-hidden">
          <div className="px-3 py-2 border-b bg-muted/30 font-medium text-xs text-muted-foreground flex items-center justify-between">
            <span>Before State</span>
          </div>
          <div className="p-3">
            {formattedBefore ? (
              <pre className="font-mono text-xs bg-slate-950 text-slate-100 p-3 rounded overflow-x-auto max-h-56 leading-relaxed whitespace-pre-wrap">
                {formattedBefore}
              </pre>
            ) : (
              <p className="text-xs text-muted-foreground italic py-2">No before state recorded</p>
            )}
          </div>
        </div>

        <div className="border rounded-md bg-background overflow-hidden">
          <div className="px-3 py-2 border-b bg-muted/30 font-medium text-xs text-muted-foreground flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <span>After State</span>
              <ArrowRight className="w-3.5 h-3.5 text-emerald-600" />
            </span>
          </div>
          <div className="p-3">
            {formattedAfter ? (
              <pre className="font-mono text-xs bg-slate-950 text-slate-100 p-3 rounded overflow-x-auto max-h-56 leading-relaxed whitespace-pre-wrap">
                {formattedAfter}
              </pre>
            ) : (
              <p className="text-xs text-muted-foreground italic py-2">No after state recorded</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
