import { Button } from "@/shared/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import { Download, ExternalLink, MoreHorizontal, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { formatDuration, formatRelativeTime, voiceLabel } from "../../../utils/format-media";
import { copy } from "../video-studio.copy";

export function VideoMetaBar({ duration, voiceId, date, busy, syncing, learnerLink, onNew, onDownload, onRegenerate }: {
  duration?: number;
  voiceId?: string;
  date?: string;
  busy: boolean;
  syncing: boolean;
  learnerLink?: string;
  onNew: () => void;
  onDownload?: () => void;
  onRegenerate?: () => void;
}) {
  const meta = [duration != null && formatDuration(duration), voiceLabel(voiceId), date && formatRelativeTime(date)].filter(Boolean).join(" · ");
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="space-y-1 text-sm text-slate-600">
        <p>{meta}</p>
        {syncing && <p role="status" className="text-xs text-slate-500">
          <span className="mr-1 inline-block size-2 rounded-full bg-amber-500" aria-hidden />{copy.syncPending}
        </p>}
      </div>
      <div className="flex items-center gap-3">
        <Button type="button" variant="outline" disabled={busy} onClick={onNew}>{copy.createNew}</Button>
        {(onDownload || onRegenerate || learnerLink) && <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" size="icon" aria-label={copy.videoActions}><MoreHorizontal aria-hidden /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {onDownload && <DropdownMenuItem onSelect={onDownload}><Download aria-hidden />{copy.download}</DropdownMenuItem>}
            {onRegenerate && <DropdownMenuItem disabled={busy} onSelect={onRegenerate}>
              <RefreshCw aria-hidden />{copy.regenerateSlides}
            </DropdownMenuItem>}
            {learnerLink && <DropdownMenuItem asChild><Link to={learnerLink}>
              <ExternalLink aria-hidden />{copy.learnerView}
            </Link></DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>}
      </div>
    </div>
  );
}
