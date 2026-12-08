import { describe, expect, it } from "@effect/vitest";

import { canvasAppAt } from "@/src/canvas/apps";

describe(canvasAppAt, () => {
  it("finds Figma on its design and file pages", () => {
    // GIVEN a Figma design file, an old-style file link, and Figma's file browser
    const urls = [
      "https://www.figma.com/design/AbC123/Landing?node-id=0-1",
      "https://www.figma.com/file/AbC123/Landing",
      "https://www.figma.com/files/recents-and-sharing",
    ];

    // WHEN looking for a design app at each
    const apps = urls.map((url) => canvasAppAt(new URL(url)));

    // THEN only the files are Figma's canvas
    expect(apps).toStrictEqual(["figma", "figma", null]);
  });

  it("finds Paper in its editor, not on its website", () => {
    // GIVEN Paper's editor and its marketing site
    const urls = ["https://app.paper.design/file/abc", "https://paper.design/"];

    // WHEN looking for a design app at each
    const apps = urls.map((url) => canvasAppAt(new URL(url)));

    // THEN only the editor is Paper's canvas
    expect(apps).toStrictEqual(["paper", null]);
  });
});
