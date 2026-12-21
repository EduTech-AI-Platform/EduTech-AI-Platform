import { useState, type ChangeEvent } from "react";
import * as XLSX from "xlsx";
import { Download, Upload } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";

type Candidate = { name: string; email: string };
type Row = Candidate & { number: number; error: string };

export function CandidateImport({ existingEmails, available, onImport }: { existingEmails: string[]; available: number; onImport: (people: Candidate[]) => void }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);

  function downloadTemplate() {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([["Name", "Email"]]), "Candidates");
    XLSX.writeFile(workbook, "interview-candidates.xlsx");
  }

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    setRows([]); setError("");
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".xlsx") || file.size > 20 * 1024 * 1024) { setError("Choose an .xlsx workbook up to 20 MB."); return; }
    setReading(true);
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const sheet = workbook.Sheets.Users ?? workbook.Sheets.Candidates ?? workbook.Sheets[workbook.SheetNames[0]];
      if (!sheet) throw new Error("The workbook has no worksheet.");
      const data = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", blankrows: true });
      const headers = (data[0] ?? []).map(value => String(value).trim().toLowerCase());
      const emailIndex = headers.indexOf("email"), nameIndex = headers.indexOf("name"), firstIndex = headers.indexOf("first name"), lastIndex = headers.indexOf("last name");
      if (emailIndex < 0 || (nameIndex < 0 && (firstIndex < 0 || lastIndex < 0))) throw new Error("The header must include Email and Name, or Email, First Name and Last Name.");
      if (data.length - 1 > 5000) throw new Error("The workbook cannot exceed 5,000 rows.");
      const seen = new Set(existingEmails.map(email => email.trim().toLowerCase()));
      const parsed: Row[] = [];
      let validCount = 0;
      data.slice(1).forEach((cells, index) => {
        if (!cells.some(value => String(value).trim())) return;
        const value = (i: number) => String(cells[i] ?? "").trim();
        const name = nameIndex >= 0 ? value(nameIndex) : `${value(lastIndex)} ${value(firstIndex)}`.trim();
        const email = value(emailIndex), normalized = email.toLowerCase();
        let issue = !name || name.length > 200 ? "Name is required (maximum 200 characters)." : !email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? "Enter a valid email (maximum 254 characters)." : seen.has(normalized) ? "Email already exists in the list or file." : "";
        if (normalized) seen.add(normalized);
        if (!issue && validCount >= available) issue = "Schedule limit of 500 candidates reached.";
        if (!issue) validCount++;
        parsed.push({ number: index + 2, name, email, error: issue });
      });
      if (!parsed.length) throw new Error("The workbook contains no candidates.");
      setRows(parsed);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not read the workbook."); }
    finally { setReading(false); }
  }

  const valid = rows.filter(row => !row.error);
  return <Dialog open={open} onOpenChange={value => { setOpen(value); if (!value) { setRows([]); setError(""); } }}>
    <Button type="button" variant="outline" onClick={() => setOpen(true)}><Upload />Import candidates</Button>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader><DialogTitle>Import candidates</DialogTitle><DialogDescription>Upload an .xlsx file and review the rows before adding them to this schedule. Candidates are added as guests.</DialogDescription></DialogHeader>
      <div className="space-y-4 text-sm">
        <Button type="button" variant="outline" onClick={downloadTemplate}><Download />Download template</Button>
        <p className="text-muted-foreground">Use Name and Email, or the First Name, Last Name and Email columns from the user import template.</p>
        <Input type="file" aria-label="Select candidate workbook" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={reading} onChange={event => void readFile(event)} />
        {reading && <p role="status">Checking workbook…</p>}
        {error && <p role="alert" className="text-destructive">{error}</p>}
        {rows.length > 0 && <><p>{valid.length} ready · {rows.length - valid.length} with errors</p><div className="max-h-64 overflow-auto rounded-md border"><table className="w-full text-left"><thead><tr><th className="p-2">Row</th><th className="p-2">Name</th><th className="p-2">Email</th><th className="p-2">Validation</th></tr></thead><tbody>{rows.map(row => <tr key={row.number} className="border-t"><td className="p-2">{row.number}</td><td className="p-2 break-words">{row.name}</td><td className="p-2 break-words">{row.email}</td><td className="p-2">{row.error || "Ready"}</td></tr>)}</tbody></table></div><Button type="button" disabled={!valid.length} onClick={() => { onImport(valid.map(({ name, email }) => ({ name, email }))); setOpen(false); setRows([]); }}>Add {valid.length} valid candidates</Button></>}
      </div>
    </DialogContent>
  </Dialog>;
}
