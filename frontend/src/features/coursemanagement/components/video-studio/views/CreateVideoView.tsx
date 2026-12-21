import { useId, type ReactNode } from "react";
import { SourcePicker, type VideoSource } from "./SourcePicker";
import { copy, linkStyle } from "../video-studio.copy";

export function CreateVideoView({ source, setSource, back, clarification, children }: {
  source: VideoSource;
  setSource: (source: VideoSource) => void;
  back?: { label: string; onClick: () => void };
  clarification?: string;
  children: ReactNode;
}) {
  const heading = useId();
  return (
    <div className="space-y-6">
      {back && <button type="button" className={linkStyle} onClick={back.onClick}>← {back.label}</button>}
      <div className="space-y-3">
        <h3 id={heading} data-view-heading tabIndex={-1} className="text-base font-semibold text-slate-900">{copy.createHeading}</h3>
        <SourcePicker source={source} onChange={setSource} labelledBy={heading} />
      </div>
      {clarification && <p role="status" className="rounded-md bg-amber-50 p-4 text-sm text-amber-900">{clarification}</p>}
      {children}
    </div>
  );
}
