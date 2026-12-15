import { Shield } from "lucide-react";
import type { AuditDTO } from "@/features/usermanagement/types";

interface AuditExpandedRowProps {
  audit: AuditDTO;
}

export function AuditExpandedRow({ audit }: AuditExpandedRowProps) {
  return (
    <div className="p-4 bg-muted/20 border-t space-y-3 text-sm">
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
    </div>
  );
}
