import { useEffect, useState } from "react";
import { Check, ChevronDown, RefreshCw, Search } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import { cvAiSettingsApi, type CvAiModelOption, type CvAiProvider } from "../api/cv-ai-settings.api";

interface Props {
  provider: CvAiProvider;
  model: string;
  onChange: (model: string) => void;
  draftKey?: string;
}

export function CloudModelPicker({ provider, model, onChange, draftKey }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [models, setModels] = useState<CvAiModelOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);

  // Keep draft credentials out of the query cache and cancel obsolete lookups.
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setFailed(false);
      try {
        const items = await cvAiSettingsApi.models(provider, draftKey, signal);
        if (!signal.aborted) setModels(items);
      } catch {
        if (!signal.aborted) {
          setModels([]);
          setFailed(true);
        }
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }, draftKey ? 500 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [provider, draftKey, refresh]);

  const query = search.trim().toLowerCase();
  const filtered = models.filter(({ name, id }) =>
    name.toLowerCase().includes(query) || id.toLowerCase().includes(query));
  const selected = models.find(({ id }) => id === model);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="cv-ai-model">Model</Label>
        <Button type="button" size="icon" variant="outline" className="h-7 w-7"
          aria-label="Tải lại model" title="Tải lại model" disabled={loading}
          onClick={() => setRefresh((value) => value + 1)}>
          <RefreshCw aria-hidden="true" className={loading ? "animate-spin" : ""} />
        </Button>
      </div>
      {loading || models.length > 0 ? (
        <Popover open={open} onOpenChange={(next) => { setOpen(next); setSearch(""); }}>
          <PopoverTrigger asChild>
            <Button id="cv-ai-model" type="button" variant="outline" role="combobox"
              aria-expanded={open} className="w-full justify-between font-normal">
              <span className="truncate">{selected?.name || model || "Chọn model…"}</span>
              <ChevronDown className="size-4 opacity-60" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-0">
            <div className="relative border-b p-2">
              <Search className="absolute top-1/2 left-5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input aria-label="Tìm model" placeholder="Tìm theo tên hoặc ID…" className="pl-9"
                value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
            <div role="listbox" aria-label="Danh sách model" className="max-h-64 overflow-y-auto overscroll-contain p-1">
              {filtered.map(({ id, name }) => (
                <button key={id} type="button" role="option" aria-selected={id === model}
                  className="flex w-full items-center justify-between gap-2 rounded-sm p-2 text-left text-sm hover:bg-accent focus:bg-accent"
                  onClick={() => { onChange(id); setOpen(false); }}>
                  <span className="min-w-0 break-words">
                    {name}
                    {name !== id && <span className="block text-xs text-muted-foreground">{id}</span>}
                  </span>
                  {id === model && <Check className="size-4 shrink-0" />}
                </button>
              ))}
              {!filtered.length && <p className="p-2 text-sm">{loading ? "Đang tải…" : "Không tìm thấy model."}</p>}
            </div>
          </PopoverContent>
        </Popover>
      ) : (
        <Input id="cv-ai-model" value={model} maxLength={96} required
          onChange={(event) => onChange(event.target.value)} />
      )}
      <p aria-live="polite" className="text-xs text-muted-foreground empty:hidden">
        {loading ? "Đang tải danh sách model…" : failed
          ? "Không tải được danh sách model. Kiểm tra key, tải lại hoặc nhập tay."
          : models.length === 0 && "Không tìm thấy model phù hợp. Bạn có thể nhập tay."}
      </p>
    </div>
  );
}
