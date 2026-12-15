import { useEffect, useRef, useState, type ReactNode } from "react";
import { Bold, Code, Image, Italic, Link2, List, ListOrdered, Quote, Underline } from "lucide-react";
import { changePendingQuestionMediaUploads, getQuestionMedia, setQuestionMediaUploadError, uploadQuestionMedia } from "@/features/testmanagement/api/questionMedia.api";
import { Button } from "@/shared/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";

interface QuestionContentEditorProps {
  id: string;
  value: string;
  maxLength: number;
  placeholder: string;
  rows: number;
  toolbarMode?: "full" | "uploadOnly";
  invalid?: boolean;
  className?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  questionId?: string;
}

export function QuestionContentEditor({
  id,
  value,
  maxLength,
  placeholder,
  rows,
  toolbarMode = "full",
  invalid = false,
  className,
  disabled = false,
  onChange,
  questionId,
}: QuestionContentEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const selectionRef = useRef<Range | null>(null);
  const previewUrls = useRef<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  useEffect(() => () => setQuestionMediaUploadError(id, false), [id]);
  useEffect(() => () => { previewUrls.current.forEach((url) => URL.revokeObjectURL(url)); }, []);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || document.activeElement === editor) return;
    editor.innerHTML = markdownToHtml(value);
    for (const element of editor.querySelectorAll<HTMLElement>("[data-media-id]")) {
      const mediaId = element.dataset.mediaId;
      if (!mediaId) continue;
      const request = getQuestionMedia(mediaId, questionId ? { questionId } : {})
        .catch((error: unknown) => questionId ? getQuestionMedia(mediaId) : Promise.reject(error));
      void request.then(({ url, contentType }) => {
        if (!element.isConnected) return;
        const media = document.createElement(contentType.startsWith("image/") ? "img" : contentType.startsWith("audio/") ? "audio" : "video");
        media.src = url;
        media.className = "max-h-72 max-w-full";
        if (media instanceof HTMLMediaElement) media.controls = true;
        element.replaceChildren(media);
      }).catch(() => { element.textContent = "Media unavailable"; });
    }
  }, [value, questionId]);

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
    const selection = window.getSelection();
    selectionRef.current = selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
    inputRef.current?.click();
  };

  const addImageUrl = () => {
    const url = window.prompt("Enter an image URL");
    if (url?.trim()) applyCommand("insertImage", url.trim());
  };

  const upload = async (file: File) => {
    setUploadError("");
    setQuestionMediaUploadError(id, false);
    setUploading(true);
    changePendingQuestionMediaUploads(1);
    try {
      const result = await uploadQuestionMedia(file);
      const editor = editorRef.current;
      if (!editor) return;
      editor.focus();
      const selection = window.getSelection();
      if (selectionRef.current && selection && editor.contains(selectionRef.current.commonAncestorContainer)) {
        selection.removeAllRanges();
        selection.addRange(selectionRef.current);
      }
      const media = document.createElement("span");
      media.dataset.mediaId = result.id;
      media.dataset.mediaKind = result.contentType.split("/")[0];
      media.contentEditable = "false";
      media.textContent = "Media";
      document.execCommand("insertHTML", false, media.outerHTML);
      syncValue();
      const preview = editor.querySelector<HTMLElement>(`[data-media-id="${result.id}"]`);
      if (preview) {
        const mediaElement = document.createElement(result.contentType.startsWith("image/") ? "img" : result.contentType.startsWith("audio/") ? "audio" : "video");
        const previewUrl = URL.createObjectURL(file);
        previewUrls.current.push(previewUrl);
        mediaElement.src = previewUrl;
        mediaElement.className = "max-h-72 max-w-full";
        if (mediaElement instanceof HTMLMediaElement) mediaElement.controls = true;
        preview.replaceChildren(mediaElement);
      }
    } catch {
      setUploadError("Upload failed. Try again or continue without this file.");
      setQuestionMediaUploadError(id, true);
    } finally {
      changePendingQuestionMediaUploads(-1);
      setUploading(false);
    }
  };

  return (
    <div className={`min-w-0 overflow-hidden rounded-md border bg-white ${invalid ? "border-destructive/50 ring-1 ring-destructive/20" : "border-input"} ${toolbarMode === "uploadOnly" ? "w-full flex-1" : ""}`}>
      {toolbarMode === "full" && <div className="flex flex-wrap items-center gap-1 border-b bg-white px-2 py-1">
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
        <ToolbarButton label="Upload media" disabled={disabled || uploading} onClick={addImage}><Image /></ToolbarButton>
        <ToolbarButton label="Insert image URL" disabled={disabled} onClick={addImageUrl}><Link2 /></ToolbarButton>
        {uploading && <span role="status" className="text-xs">Uploading…</span>}
        {uploadError && <span role="alert" className="text-xs text-destructive">{uploadError} <button type="button" onClick={() => { setUploadError(""); setQuestionMediaUploadError(id, false); }}>Dismiss</button></span>}
        <ToolbarButton label="Insert link" disabled={disabled} onClick={addLink}><Link2 /></ToolbarButton>
        <ToolbarButton label="Code block" disabled={disabled} onClick={() => applyCommand("formatBlock", "pre")}><Code /></ToolbarButton>
      </div>}
      <div className={`relative ${toolbarMode === "uploadOnly" ? "flex min-w-0 items-center" : ""}`}>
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
          aria-invalid={invalid || undefined}
          onInput={syncValue}
          className={`${toolbarMode === "uploadOnly" ? "min-h-10 min-w-0 flex-1" : `min-h-16 w-full ${rows >= 8 ? "min-h-48" : "min-h-28"}`} whitespace-pre-wrap break-words px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring ${className ?? ""}`}
        />
        {toolbarMode === "uploadOnly" && <Button type="button" size="sm" variant="ghost" className="h-10 shrink-0 gap-1 rounded-none border-l px-3 text-xs" title="Upload file" aria-label="Upload file" disabled={disabled || uploading} onMouseDown={(event) => event.preventDefault()} onClick={addImage}>
          <Image className="h-4 w-4" /> Upload file
        </Button>}
      </div>
      {toolbarMode === "uploadOnly" && (uploading || uploadError) && <div className="border-t px-3 py-1">
        {uploading && <span role="status" className="text-xs">Uploading…</span>}
        {uploadError && <span role="alert" className="text-xs text-destructive">{uploadError} <button type="button" onClick={() => { setUploadError(""); setQuestionMediaUploadError(id, false); }}>Dismiss</button></span>}
      </div>}
      <input ref={inputRef} type="file" className="hidden" accept="image/jpeg,image/png,image/webp,audio/mpeg,audio/wav,audio/mp4,video/mp4,video/webm" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void upload(file); }} />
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
  text = text.replace(/!\[(image|audio|video)\]\(media:\/\/([0-9a-f-]{36})\)/gi, (_match, kind: string, id: string) => `<span contenteditable="false" data-media-id="${id}" data-media-kind="${kind}">Loading media…</span>`);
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
    if (element.dataset.mediaId) return `![${element.dataset.mediaKind ?? "image"}](media://${element.dataset.mediaId})`;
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
