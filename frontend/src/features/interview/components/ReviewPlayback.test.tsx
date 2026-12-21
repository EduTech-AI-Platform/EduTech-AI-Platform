import { render, screen, fireEvent } from "@testing-library/react";
import { expect, it } from "vitest";
import { ReviewPlayback } from "./ReviewPlayback";

it("seeks to evidence and transcript, saves only playback markers and restores them in this tab", () => {
  const media = [{ kind: "VIDEO" as const, mimeType: "video/webm", url: "/recording/xyz?signature=private" }];
  const transcript = [{ speaker: "CANDIDATE" as const, startMs: 32000, text: "Example" }];
  const page = <ReviewPlayback media={media} transcript={transcript} />;
  const view = render(page);
  const video = screen.getByLabelText("Recording of the interview") as HTMLVideoElement;
  fireEvent.click(screen.getByRole("button", { name: "00:32" }));
  expect(video.currentTime).toBe(32);
  fireEvent.change(screen.getByLabelText("Playback speed"), { target: { value: "1.5" } });
  expect(video.playbackRate).toBe(1.5);
  fireEvent.click(screen.getByText("Bookmark 00:32"));
  expect(JSON.stringify(sessionStorage)).not.toContain("signature=private");
  view.rerender(<ReviewPlayback media={media} transcript={transcript} citation={{ nonce: 1, milliseconds: 42000 }} />);
  expect(video.currentTime).toBe(42);
  view.unmount();
  render(page);
  expect(screen.getByText("Resume at 00:42")).toBeInTheDocument();
  expect(screen.getByLabelText("Remove bookmark 00:32")).toBeInTheDocument();
});
