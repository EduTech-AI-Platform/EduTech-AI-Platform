import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ReviewTranscriptPanel as TranscriptPanel } from "./TranscriptPanel";

const props = {
  transcript: [
    { speaker: "INTERVIEWER" as const, startMs: 1000, endMs: 3000, text: "Kinh nghiệm?" },
    { speaker: "CANDIDATE" as const, startMs: 4000, endMs: 6000, text: "Đã làm Java" },
  ],
  media: [{ kind: "AUDIO" as const, url: "/audio", mimeType: "audio/webm", offsetMs: 1000 }],
  seek: null, citations: new Map(), onCriterion: vi.fn(), open: true, onClose: vi.fn(),
};

it("finds unaccented Vietnamese without losing the original evidence indices and clears search on external seek", () => {
  const { rerender } = render(<TranscriptPanel {...props} media={[]} />);
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "da lam" } });
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  expect(screen.getByText("Đã làm Java").closest("li")).toHaveAttribute("id", "segment-1");
  expect(screen.queryByRole("combobox")).toBeNull();
  rerender(<TranscriptPanel {...props} media={[]} seek={{ milliseconds: 1000, nonce: 1 }} highlighted={0} />);
  expect(screen.getByRole("searchbox")).toHaveValue("");
  expect(screen.getByText("Kinh nghiệm?").closest("li")).toHaveAttribute("data-highlighted", "true");
});

it("seeks using the audio offset, follows playback, and adjusts speed", () => {
  render(<TranscriptPanel {...props} />);
  const player = screen.getByLabelText<HTMLVideoElement>("Recording of the interview");
  fireEvent.click(screen.getByRole("button", { name: /Seek to second 4/ }));
  expect(player.currentTime).toBe(3);
  expect(screen.getByText("Đã làm Java").closest("li")).toHaveAttribute("data-highlighted", "true");
  player.currentTime = 0;
  fireEvent.timeUpdate(player);
  expect(screen.getByText("Kinh nghiệm?").closest("li")).toHaveAttribute("data-highlighted", "true");
  fireEvent.change(screen.getByRole("combobox", { name: "Playback speed" }), { target: { value: "1.5" } });
  expect(player.playbackRate).toBe(1.5);
});
