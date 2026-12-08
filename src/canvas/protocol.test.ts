import { describe, expect, it } from "@effect/vitest";

import { isCanvasMessage } from "@/src/canvas/protocol";

describe(isCanvasMessage, () => {
  it("takes the Figma copy request and nothing else", () => {
    // GIVEN the request, a frame message and a string
    const messages = [
      { type: "copy-figma-page" },
      { type: "read-frames" },
      "copy-figma-page",
    ];

    // WHEN checking each
    const checked = messages.map(isCanvasMessage);

    // THEN only the request passes
    expect(checked).toStrictEqual([true, false, false]);
  });
});
