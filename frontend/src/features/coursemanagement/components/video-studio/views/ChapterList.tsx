import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { RefreshCw } from "lucide-react";
import { useState } from "react";
import type { Chapter } from "../../../types/lesson-media.types";
import { formatDuration } from "../../../utils/format-media";
import { copy, primary } from "../video-studio.copy";

export function ChapterList({ chapters, busy, onSeek, onRegenerate }: {
  chapters: Chapter[];
  busy: boolean;
  onSeek: (seconds: number) => void;
  onRegenerate?: (sceneId: string, instruction?: string) => Promise<boolean>;
}) {
  const [sceneId, setSceneId] = useState<string>();
  const [instruction, setInstruction] = useState("");
  if (!chapters.length) return <p className="text-sm text-slate-500">{copy.noChapters}</p>;
  return (
    <section aria-label={copy.chapters}>
      <ul className="divide-y divide-slate-200">
        {chapters.map(chapter => <li key={chapter.sceneId ?? chapter.startSeconds}
          className="group flex flex-col items-start justify-between gap-1 py-1 sm:flex-row sm:items-center sm:gap-2">
          <button type="button" className="flex w-full min-w-0 flex-1 gap-3 rounded-md p-2 text-left text-sm text-slate-800 hover:bg-blue-50"
            onClick={() => onSeek(chapter.startSeconds)}>
            <span className="font-medium tabular-nums text-blue-800">{formatDuration(chapter.startSeconds)}</span>
            {chapter.title}
          </button>
          {onRegenerate && chapter.sceneId && <Button type="button" size="sm" variant="ghost" disabled={busy}
            className="self-end pointer-fine:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 max-sm:pointer-fine:hidden max-sm:pointer-fine:group-hover:inline-flex max-sm:pointer-fine:group-focus-within:inline-flex sm:self-auto"
            onClick={() => { setInstruction(""); setSceneId(chapter.sceneId); }}>
            <RefreshCw aria-hidden />{copy.regenerateChapter}
          </Button>}
        </li>)}
      </ul>
      <Dialog open={Boolean(sceneId)} onOpenChange={open => { if (!open && !busy) setSceneId(undefined); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{copy.regenerateChapter}</DialogTitle>
            <DialogDescription>{copy.regenerateHint}</DialogDescription>
          </DialogHeader>
          <form className="space-y-6" onSubmit={async event => {
            event.preventDefault();
            if (!busy && sceneId && await onRegenerate?.(sceneId, instruction.trim() || undefined)) setSceneId(undefined);
          }}>
            <label className="block space-y-2 text-sm">
              <span>{copy.instruction}</span>
              <Input maxLength={2000} value={instruction} onChange={event => setInstruction(event.target.value)} />
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={busy} onClick={() => setSceneId(undefined)}>{copy.cancel}</Button>
              <Button type="submit" className={primary} disabled={busy}>{copy.regenerate}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
