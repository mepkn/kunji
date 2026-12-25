import { describe, expect, it } from "vitest";
import { maskKey } from "./keys";

describe("maskKey", () => {
  it("shows the known prefix and last 4", () => {
    expect(maskKey("anthropic", "F3x9")).toBe("sk-ant-…F3x9");
    expect(maskKey("custom:openrouter", "abcd")).toBe("…abcd");
  });
});
