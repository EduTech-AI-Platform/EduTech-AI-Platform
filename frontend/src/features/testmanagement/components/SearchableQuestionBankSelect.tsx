import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";

type BankOption = { id?: string | number; name?: string };

export function SearchableQuestionBankSelect({ value, banks, onChange, placeholder, disabled = false }: {
  value: string;
  banks: BankOption[];
  onChange: (value: string) => void;
  placeholder: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const selectedBank = banks.find((bank) => String(bank.id) === value);
  const filteredBanks = banks.filter((bank) => bank.name?.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));

  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild><Button type="button" variant="outline" role="combobox" aria-expanded={open} disabled={disabled} className="w-full justify-between font-normal"><span className="truncate">{selectedBank?.name ?? placeholder}</span><ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" /></Button></PopoverTrigger>
    <PopoverContent align="start" className="p-2" style={{ width: "var(--radix-popover-trigger-width)" }}>
      <Input autoFocus value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search draft banks..." aria-label="Search draft banks" />
      <div role="listbox" aria-label={placeholder} className="mt-2 max-h-60 space-y-1 overflow-y-auto">
        {filteredBanks.length ? filteredBanks.map((bank) => <button key={String(bank.id)} type="button" role="option" aria-selected={String(bank.id) === value} className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground" onClick={() => { onChange(String(bank.id)); setOpen(false); setSearch(""); }}><Check className={`h-4 w-4 shrink-0 ${String(bank.id) === value ? "opacity-100" : "opacity-0"}`} /><span className="truncate">{bank.name}</span></button>) : <p className="px-2 py-3 text-sm text-muted-foreground">No draft banks found.</p>}
      </div>
    </PopoverContent>
  </Popover>;
}
