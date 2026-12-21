import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { VersionList } from "./VersionList";

it("formats duration and requires confirmation before using a previous version", async () => {
  const onPreview = vi.fn();
  const onRestore = vi.fn(async () => true);
  const snapshot = { slides: [], transcript: [] };
  const date = new Date().toISOString();
  const { container } = render(<VersionList versions={[
    { videoId: "old", version: 2, voiceId: "internal-id", durationSeconds: 168.54, active: false, createdAt: date, snapshot },
    { videoId: "new", version: 3, voiceId: "internal-id", durationSeconds: 185.5, active: true, createdAt: date, snapshot },
  ]} busy={false} onPreview={onPreview} onRestore={onRestore} />);
  expect(screen.getByRole("button", { name: /Version 3.*3:05/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Version 2.*2:48/ }));
  expect(onPreview).toHaveBeenCalledWith("old");
  expect(container.textContent).not.toMatch(/\?|internal-id/);
  fireEvent.click(screen.getByRole("button", { name: "Use this version" }));
  expect(onRestore).not.toHaveBeenCalled();
  const dialog = screen.getByRole("dialog");
  expect(dialog).toHaveTextContent("Use version 2 for this lesson?");
  fireEvent.click(within(dialog).getByRole("button", { name: "Use this version" }));
  expect(onRestore).toHaveBeenCalledWith(2);
  expect(await screen.findByText("In use")).toBeInTheDocument();
});
