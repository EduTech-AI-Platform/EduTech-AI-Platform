import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { cn } from "@/shared/lib/utils";
import { useState } from "react";
import type { VideoVersion } from "../../../api/lesson-media.api";
import { formatDuration, formatRelativeTime } from "../../../utils/format-media";
import { copy, primary } from "../video-studio.copy";

export function VersionList({ versions, selectedId, busy, onPreview, onRestore }: {
  versions: VideoVersion[];
  selectedId?: string;
  busy: boolean;
  onPreview: (videoId: string) => void;
  onRestore: (version: number) => Promise<boolean>;
}) {
  const [confirm, setConfirm] = useState<VideoVersion>();
  if (!versions.length) return <p className="text-sm text-slate-500">{copy.noVersions}</p>;
  return (
    <>
      <ul className="divide-y divide-slate-200">
        {[...versions].sort((a, b) => b.version - a.version).map(version => {
          const selected = selectedId ? selectedId === version.videoId : version.active;
          return <li key={version.videoId} className="flex flex-wrap items-center justify-between gap-3 py-2">
            <button type="button" aria-pressed={selected} onClick={() => onPreview(version.videoId)}
              className={cn("min-w-0 flex-1 rounded-md p-2 text-left text-sm hover:bg-slate-50",
                selected ? "bg-blue-50 text-blue-800" : "text-slate-700")}>
              <span aria-hidden className="mr-2">{selected ? "●" : "○"}</span>
              <span className="font-medium">{copy.version(version.version)}</span>
              <span className="ml-2 text-xs text-slate-500">
                {[formatDuration(version.durationSeconds), formatRelativeTime(version.createdAt)].filter(Boolean).join(" · ")}
              </span>
            </button>
            {version.active ? <span className="px-2 text-xs font-medium text-emerald-700">{copy.active}</span>
              : version.snapshot && <Button type="button" variant="outline" size="sm" disabled={busy}
                onClick={() => setConfirm(version)}>{copy.useVersion}</Button>}
          </li>;
        })}
      </ul>
      <Dialog open={Boolean(confirm)} onOpenChange={open => { if (!open && !busy) setConfirm(undefined); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{copy.useVersion}</DialogTitle>
            <DialogDescription>{confirm && copy.confirmVersion(confirm.version)}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirm(undefined)}>{copy.cancel}</Button>
            <Button type="button" className={primary} disabled={busy} onClick={async () => {
              if (confirm && await onRestore(confirm.version)) setConfirm(undefined);
            }}>{copy.useVersion}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
