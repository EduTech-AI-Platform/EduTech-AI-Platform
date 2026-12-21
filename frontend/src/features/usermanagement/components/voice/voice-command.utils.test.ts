import { describe, expect, it } from "vitest";
import { parseVoiceCommand } from "./voice-command.utils";

describe("parseVoiceCommand", () => {
  it("matches exact standalone Vietnamese and English commands with punctuation", () => {
    expect(parseVoiceCommand("Tiếp theo.", "vi-VN")).toBe("next");
    expect(parseVoiceCommand("bỏ qua", "vi-VN")).toBe("skip");
    expect(parseVoiceCommand("quay lại", "vi-VN")).toBe("back");
    expect(parseVoiceCommand("nói lại", "vi-VN")).toBe("retry");
    expect(parseVoiceCommand("kết thúc", "vi-VN")).toBe("finish");
    expect(parseVoiceCommand("Next!", "en-US")).toBe("next");
  });

  it("does not trigger a command inside a longer dictated sentence", () => {
    expect(parseVoiceCommand("Kinh nghiệm 5 năm, tiếp theo sẽ dạy Java", "vi-VN")).toBeNull();
    expect(parseVoiceCommand("Moving to next module in Spring Boot", "en-US")).toBeNull();
  });
});
