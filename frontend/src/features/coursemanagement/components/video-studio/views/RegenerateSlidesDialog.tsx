import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { useState } from "react";
import type { OnlineSlideItem } from "../../../types/online-course.types";
import { copy, primary } from "../video-studio.copy";

export function RegenerateSlidesDialog({ slides, busy, onClose, onRegenerate }: {
  slides: OnlineSlideItem[];
  busy: boolean;
  onClose: () => void;
  onRegenerate: (ids: string[]) => Promise<boolean>;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{copy.regenerateSlides}</DialogTitle>
          <DialogDescription>{copy.regenerateSlidesHint}</DialogDescription>
        </DialogHeader>
        <ul className="max-h-[45vh] space-y-3 overflow-y-auto">
          {slides.map((slide, index) => <li key={slide.id}>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-1 accent-blue-700" checked={selected.includes(slide.id)}
                onChange={event => setSelected(ids => event.target.checked ? [...ids, slide.id] : ids.filter(id => id !== slide.id))} />
              <span>{copy.slidePreview(index + 1)} · {slide.title}</span>
            </label>
          </li>)}
        </ul>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>{copy.cancel}</Button>
          <Button type="button" className={primary} disabled={busy || !selected.length}
            onClick={async () => { if (await onRegenerate(selected)) onClose(); }}>{copy.regenerate}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
