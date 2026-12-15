import { copy } from "../components/video-studio/video-studio.copy";

export function friendlyError(message?: string) {
  if (/POLICY_REJECTED|^REJECT$|educational topic/i.test(message ?? "")) return copy.policyRejected;
  if (/\bCLARIFY\b/i.test(message ?? "")) return copy.clarify;
  if (/speaker notes/i.test(message ?? "")) return copy.speakerNotes;
  if (/render|ffmpeg|chromium/i.test(message ?? "")) return copy.renderFailed;
  return copy.generationFailed;
}
