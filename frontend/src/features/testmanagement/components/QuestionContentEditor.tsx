import { useEffect, useRef, type ReactNode } from "react";
import { Bold, Code, Image, Italic, Link2, List, ListOrdered, Quote, Underline } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";

interface QuestionContentEditorProps {
  id: string;
  value: string;
  maxLength: number;
  placeholder: string;
  rows: number;
  className?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}

export function QuestionContentEditor({
  id,
  value,
  maxLength,
  placeholder,
  rows,
  className,
  disabled = false,
  onChange,
}: QuestionContentEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || document.activeElement === editor) return;
    editor.innerHTML = markdownToHtml(value);
  }, [value]);

  const syncValue = () => {
    const editor = editorRef.current;
    if (!editor) return;
    const nextValue = htmlToMarkdown(editor.innerHTML);
    if (nextValue.length > maxLength) {
      editor.innerHTML = markdownToHtml(value);
      return;
    }
    onChange(nextValue);
  };

  const applyCommand = (command: string, commandValue?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, commandValue);
    syncValue();
  };

  const addLink = () => {
    const url = window.prompt("Enter a link URL");
    if (url?.trim()) applyCommand("createLink", url.trim());
  };

  const addImage = () => {
    const url = window.prompt("Enter an image URL");
    if (url?.trim()) applyCommand("insertImage", url.trim());
  };

  return (
    <div className="overflow-hidden rounded-md border border-input bg-white">
      <div className="flex flex-wrap items-center gap-1 border-b bg-white px-2 py-1">
        <Select disabled={disabled} onValueChange={(value) => applyCommand("formatBlock", value)}>
          <SelectTrigger className="h-8 w-28 border-0 bg-transparent px-2 text-xs shadow-none" aria-label="Paragraph style">
            <SelectValue placeholder="Normal" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="p">Normal</SelectItem>
            <SelectItem value="h1">Heading 1</SelectItem>
            <SelectItem value="h2">Heading 2</SelectItem>
            <SelectItem value="h3">Heading 3</SelectItem>
            <SelectItem value="blockquote">Quote</SelectItem>
            <SelectItem value="pre">Code block</SelectItem>
          </SelectContent>
        </Select>
        <span className="mx-1 h-5 w-px bg-border" />
        <ToolbarButton label="Bold" disabled={disabled} onClick={() => applyCommand("bold")}><Bold /></ToolbarButton>
        <ToolbarButton label="Italic" disabled={disabled} onClick={() => applyCommand("italic")}><Italic /></ToolbarButton>
        <ToolbarButton label="Underline" disabled={disabled} onClick={() => applyCommand("underline")}><Underline /></ToolbarButton>
        <ToolbarButton label="Quote" disabled={disabled} onClick={() => applyCommand("formatBlock", "blockquote")}><Quote /></ToolbarButton>
        <ToolbarButton label="Bulleted list" disabled={disabled} onClick={() => applyCommand("insertUnorderedList")}><List /></ToolbarButton>
        <ToolbarButton label="Numbered list" disabled={disabled} onClick={() => applyCommand("insertOrderedList")}><ListOrdered /></ToolbarButton>
        <span className="mx-1 h-5 w-px bg-border" />
        <ToolbarButton label="Insert image" disabled={disabled} onClick={addImage}><Image /></ToolbarButton>
        <ToolbarButton label="Insert link" disabled={disabled} onClick={addLink}><Link2 /></ToolbarButton>
        <ToolbarButton label="Code block" disabled={disabled} onClick={() => applyCommand("formatBlock", "pre")}><Code /></ToolbarButton>
      </div>
      <div className="relative">
        {!value && <span className="pointer-events-none absolute left-3 top-2 text-sm text-muted-foreground">{placeholder}</span>}
        <div
          ref={editorRef}
          id={id}
          role="textbox"
          aria-label="Question content"
          aria-multiline="true"
          contentEditable={!disabled}
          suppressContentEditableWarning
          spellCheck={false}
          aria-readonly={disabled}
          aria-disabled={disabled}
          onInput={syncValue}
          className={`min-h-16 w-full whitespace-pre-wrap break-words px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring ${rows >= 8 ? "min-h-48" : "min-h-28"} ${className ?? ""}`}
        />
      </div>
    </div>
  );
}

function ToolbarButton({ label, disabled, onClick, children }: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return <Button type="button" size="sm" variant="ghost" className="h-8 w-8 p-0" title={label} aria-label={label} disabled={disabled} onMouseDown={(event) => event.preventDefault()} onClick={onClick}>
    <span className="h-4 w-4 [&>svg]:h-4 [&>svg]:w-4">{children}</span>
  </Button>;
}

function markdownToHtml(value: string): string {
  const lines = value.split("\n");
  const output: string[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (line.startsWith("```")) {
      const codeLines: string[] = [];
      index++;
      while (index < lines.length && !lines[index].startsWith("```")) codeLines.push(escapeHtml(lines[index++]));
      index++;
      output.push(`<pre><code>${codeLines.join("\n")}</code></pre>`);
      continue;
    }
    const listType = /^\s*[-*+]\s+/.test(line) ? "ul" : /^\s*\d+\.\s+/.test(line) ? "ol" : null;
    if (listType) {
      const items: string[] = [];
      while (index < lines.length && (listType === "ul" ? /^\s*[-*+]\s+/.test(lines[index]) : /^\s*\d+\.\s+/.test(lines[index]))) {
        items.push(`<li>${renderInline(lines[index].replace(listType === "ul" ? /^\s*[-*+]\s+/ : /^\s*\d+\.\s+/, ""))}</li>`);
        index++;
      }
      output.push(`<${listType}>${items.join("")}</${listType}>`);
      continue;
    }
    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    if (heading) output.push(`<h${heading[1].length}>${renderInline(heading[2])}</h${heading[1].length}>`);
    else if (line.startsWith("> ")) output.push(`<blockquote>${renderInline(line.slice(2))}</blockquote>`);
    else output.push(`<div>${line ? renderInline(line) : "<br>"}</div>`);
    index++;
  }
  return output.join("");
}

function renderInline(value: string): string {
  let text = escapeHtml(value);
  text = text.replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g, (_match, alt: string, url: string) => `<img src="${url}" alt="${alt}">`);
  text = text.replace(/\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/g, (_match, label: string, url: string) => `<a href="${url}">${label}</a>`);
  text = text.replace(/`([^`]+)`/g, "<code>$1</code>");
  text = text.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/\*(.+?)\*/g, "<em>$1</em>");
  text = text.replace(/__(.+?)__/g, "<u>$1</u>");
  return text;
}

function htmlToMarkdown(html: string): string {
  const body = new DOMParser().parseFromString(html, "text/html").body;
  const serialize = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    const element = node as HTMLElement;
    const content = Array.from(element.childNodes).map(serialize).join("");
    switch (element.tagName) {
      case "STRONG": case "B": return `**${content}**`;
      case "EM": case "I": return `*${content}*`;
      case "U": return `__${content}__`;
      case "A": return `[${content}](${element.getAttribute("href") ?? ""})`;
      case "IMG": return `![${element.getAttribute("alt") ?? "image"}](${element.getAttribute("src") ?? ""})`;
      case "CODE": return `\`${content}\``;
      case "PRE": return `\n\`\`\`\n${element.textContent ?? content}\n\`\`\`\n`;
      case "H1": case "H2": case "H3": return `\n${"#".repeat(Number(element.tagName.slice(1)))} ${content}\n`;
      case "BLOCKQUOTE": return `\n> ${content}\n`;
      case "UL": return `\n${Array.from(element.children).map((item) => `- ${serialize(item)}`).join("\n")}\n`;
      case "OL": return `\n${Array.from(element.children).map((item, itemIndex) => `${itemIndex + 1}. ${serialize(item)}`).join("\n")}\n`;
      case "LI": return content;
      case "BR": return "\n";
      case "DIV": case "P": return `${content}\n`;
      default: return content;
    }
  };
  return Array.from(body.childNodes).map(serialize).join("").replace(/\n{3,}/g, "\n\n").replace(/^\n+|\n+$/g, "");
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
