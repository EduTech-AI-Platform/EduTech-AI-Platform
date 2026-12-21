export async function enterExamFullscreen(): Promise<void> {
  if (document.fullscreenElement) return;

  const root = document.documentElement;
  if (!document.fullscreenEnabled || typeof root.requestFullscreen !== "function") {
    throw new Error("Full-screen mode is not supported by this browser. Please use a supported browser to take the exam.");
  }

  try {
    await root.requestFullscreen();
  } catch {
    throw new Error("Full-screen mode is required. Allow full-screen access in your browser and try again.");
  }

  if (!document.fullscreenElement) {
    throw new Error("Full-screen mode is required to continue the exam.");
  }
}

export async function exitExamFullscreen(): Promise<void> {
  if (!document.fullscreenElement || typeof document.exitFullscreen !== "function") return;
  try {
    await document.exitFullscreen();
  } catch {
    // The submitted exam can still finish if the browser refuses to exit fullscreen.
  }
}
