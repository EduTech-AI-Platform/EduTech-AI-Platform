import { java } from "@codemirror/lang-java";
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { basicSetup } from "codemirror";
import { exceedsCodeLimit } from "@/features/testmanagement/utils/codeLimit";
import { useEffect, useRef } from "react";

const EDITOR_MIN_HEIGHT = "320px";
const COMPACT_MIN_HEIGHT = "96px";
const EDITOR_MAX_HEIGHT = "560px";

function editorTheme(minHeight: string) {
  return EditorView.theme({
    "&": {
      minHeight,
      maxHeight: EDITOR_MAX_HEIGHT,
      fontSize: "13px",
      backgroundColor: "#ffffff",
      color: "#1f2937",
    },
    "&.cm-focused": { outline: "2px solid rgba(14, 129, 123, 0.35)" },
    ".cm-scroller": {
      minHeight,
      maxHeight: EDITOR_MAX_HEIGHT,
      overflow: "auto",
      fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
      lineHeight: "1.6",
    },
  });
}

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  readOnly: boolean;
  ariaLabel: string;
  compact?: boolean;
  maxLength?: number;
  onRejected?: () => void;
}

export function CodeEditor({
  value,
  onChange,
  readOnly,
  ariaLabel,
  compact = false,
  maxLength,
  onRejected,
}: CodeEditorProps) {
  const host = useRef<HTMLDivElement | null>(null);
  const view = useRef<EditorView | null>(null);
  const reportChange = useRef(onChange);
  const reportRejected = useRef(onRejected);
  const lockCompartment = useRef(new Compartment());
  const firstRender = useRef({ value, readOnly, ariaLabel, compact, maxLength });

  useEffect(() => {
    reportChange.current = onChange;
    reportRejected.current = onRejected;
  });

  useEffect(() => {
    const parent = host.current;
    if (!parent) return;
    const first = firstRender.current;
    const editor = new EditorView({
      parent,
      state: EditorState.create({
        doc: first.value,
        extensions: [
          basicSetup,
          java(),
          editorTheme(first.compact ? COMPACT_MIN_HEIGHT : EDITOR_MIN_HEIGHT),
          EditorView.contentAttributes.of({ "aria-label": first.ariaLabel }),
          EditorState.changeFilter.of((transaction) => {
            if (
              !transaction.docChanged ||
              !exceedsCodeLimit(
                transaction.startState.doc.length,
                transaction.newDoc.length,
                first.maxLength,
              )
            ) {
              return true;
            }
            reportRejected.current?.();
            return false;
          }),
          lockCompartment.current.of([
            EditorState.readOnly.of(first.readOnly),
            EditorView.editable.of(!first.readOnly),
          ]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              reportChange.current(update.state.doc.toString());
            }
          }),
        ],
      }),
    });
    view.current = editor;
    return () => {
      editor.destroy();
      view.current = null;
    };
  }, []);

  useEffect(() => {
    const editor = view.current;
    if (!editor) return;
    const current = editor.state.doc.toString();
    if (current !== value) {
      editor.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  useEffect(() => {
    view.current?.dispatch({
      effects: lockCompartment.current.reconfigure([
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
      ]),
    });
  }, [readOnly]);

  return (
    <div
      ref={host}
      className="overflow-hidden rounded-lg border border-[#D8E1E2] bg-white"
    />
  );
}
