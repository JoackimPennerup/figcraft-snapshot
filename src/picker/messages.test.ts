import { describe, expect, it } from "@effect/vitest";

import {
  canvasCopiedMessage,
  canvasOfferMessage,
  copiedMessage,
  crawlingMessage,
  failedMessage,
  figmaCopiedMessage,
  pasteShortcut,
  pickingMessage,
  plainText,
  pressToCopyMessage,
  siteCopiedMessage,
  wholePageShortcut,
  wholeSiteShortcut,
} from "@/src/picker/messages";

const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)";

describe(pasteShortcut, () => {
  it("uses ⌘V on Apple platforms and Ctrl+V elsewhere", () => {
    // GIVEN a Mac and a Windows user agent
    const agents = [MAC, WINDOWS];

    // WHEN naming the paste shortcut
    const shortcuts = agents.map(pasteShortcut);

    // THEN each gets its own
    expect(shortcuts).toStrictEqual(["⌘V", "Ctrl+V"]);
  });
});

describe(copiedMessage, () => {
  it("says to paste, with the paste shortcut as a key", () => {
    // GIVEN a copy that left nothing out
    const warnings: string[] = [];

    // WHEN writing the message
    const message = copiedMessage(warnings, MAC);

    // THEN it is done, and names the key
    expect(message).toStrictEqual({
      tone: "done",
      parts: ["Snapshot copied · paste with ", { key: "⌘V" }, " in FigCraft"],
    });
  });

  it("lists each kind of thing left out, capitalised, as a warning", () => {
    // GIVEN a copy that left out two kinds of things
    const warnings = [
      "iframes from other sites were left out",
      "filters other than blur and drop-shadow were left out",
    ];

    // WHEN writing the message
    const message = copiedMessage(warnings, MAC);

    // THEN it warns, with one detail line per kind
    expect([message.tone, message.details]).toStrictEqual([
      "warn",
      [
        "Iframes from other sites were left out",
        "Filters other than blur and drop-shadow were left out",
      ],
    ]);
  });
});

describe(failedMessage, () => {
  it("gives the error's message under the line", () => {
    // GIVEN a clipboard error
    const error = new Error("Document is not focused.");

    // WHEN writing the message
    const message = failedMessage(error);

    // THEN it is an error that says why
    expect(message).toStrictEqual({
      tone: "error",
      parts: ["Couldn't copy the snapshot"],
      details: ["Document is not focused."],
    });
  });
});

describe(pickingMessage, () => {
  it("lists the shortcuts with this platform's modifier", () => {
    // GIVEN a Windows user agent
    const agent = WINDOWS;

    // WHEN writing the picking hints
    const { hints } = pickingMessage(agent);

    // THEN each shortcut's keys are named for Windows
    expect(hints.map(({ keys }) => keys.join(" "))).toStrictEqual([
      "↵",
      "↑ ↓ ← →",
      "Ctrl+↵",
      "Ctrl+Shift+↵",
      "Esc",
    ]);
  });
});

describe(canvasOfferMessage, () => {
  it("names the design app it offers the canvas of", () => {
    // GIVEN Figma and Paper
    const apps = ["figma", "paper"] as const;

    // WHEN offering each canvas
    const lines = apps.map((app) => plainText(canvasOfferMessage(app).parts));

    // THEN the offer names the app
    expect(lines).toStrictEqual([
      "Copy the whole Figma canvas?",
      "Copy the whole Paper canvas?",
    ]);
  });
});

describe(wholePageShortcut, () => {
  it("is ⌘↵ on Apple platforms and Ctrl+↵ elsewhere", () => {
    // GIVEN a Mac and a Windows user agent
    const agents = [MAC, WINDOWS];

    // WHEN naming the whole-page shortcut
    const shortcuts = agents.map(wholePageShortcut);

    // THEN each gets its own
    expect(shortcuts).toStrictEqual(["⌘↵", "Ctrl+↵"]);
  });
});

describe(wholeSiteShortcut, () => {
  it("is ⌘⇧↵ on Apple platforms and Ctrl+Shift+↵ elsewhere", () => {
    // GIVEN a Mac and a Windows user agent
    const agents = [MAC, WINDOWS];

    // WHEN naming the whole-site shortcut
    const shortcuts = agents.map(wholeSiteShortcut);

    // THEN each gets its own
    expect(shortcuts).toStrictEqual(["⌘⇧↵", "Ctrl+Shift+↵"]);
  });
});

describe(crawlingMessage, () => {
  it("says which page of how many, its path, and how to stop", () => {
    // GIVEN the fourth page of seventeen known
    const at = { page: 4, known: 17, path: "/pricing" };

    // WHEN describing the copy's progress
    const message = crawlingMessage(at.page, at.known, at.path);

    // THEN the bar shows all of it, and how far along it is
    expect(message).toStrictEqual({
      tone: "busy",
      parts: ["Copying the site · page 4 of 17"],
      hints: [{ keys: ["Esc"], label: "stop and keep what's copied" }],
      details: ["/pricing"],
      progress: 4 / 17,
    });
  });

  it("never knows of fewer pages than the one it is on", () => {
    // GIVEN a page past the count of pages known when it started
    const at = { page: 3, known: 2, path: "/a" };

    // WHEN describing the copy's progress
    const message = crawlingMessage(at.page, at.known, at.path);

    // THEN it counts at least that page, and is not past the end
    expect([plainText(message.parts), message.progress]).toStrictEqual([
      "Copying the site · page 3 of 3",
      1,
    ]);
  });
});

describe(siteCopiedMessage, () => {
  it("counts the pages and says what was left out", () => {
    // GIVEN a copy of one page and one of three with a warning
    const copies = { one: 1, three: 3 };

    // WHEN writing the message for each
    const one = siteCopiedMessage(copies.one, [], MAC);

    const three = siteCopiedMessage(
      copies.three,
      ["stopped at 50 pages"],
      WINDOWS
    );

    // THEN each counts its pages, with the paste shortcut and the warning
    expect([
      plainText(one.parts),
      plainText(three.parts),
      three.details,
    ]).toStrictEqual([
      "Site copied, 1 page · paste with ⌘V in FigCraft",
      "Site copied, 3 pages · paste with Ctrl+V in FigCraft",
      ["Stopped at 50 pages"],
    ]);
  });
});

describe(pressToCopyMessage, () => {
  it("asks for Enter to copy the pages", () => {
    // GIVEN twelve pages ready
    const pages = 12;

    // WHEN asking for the key press
    const message = pressToCopyMessage(pages);

    // THEN the bar says how many and which keys
    expect([plainText(message.parts), message.hints]).toStrictEqual([
      "12 pages ready, but the clipboard needs a key press",
      [
        { keys: ["↵"], label: "copy" },
        { keys: ["Esc"], label: "drop them" },
      ],
    ]);
  });
});

describe(figmaCopiedMessage, () => {
  it("says to paste, or how to copy by hand when Figma's copy couldn't run", () => {
    // GIVEN each way Figma's copy can go
    const copies = ["copied", "empty", "no-api", "refused"] as const;

    // WHEN writing the message for each on a Mac
    const messages = copies.map((copy) => figmaCopiedMessage(copy, MAC));

    // THEN each says what happened and what to do
    expect(
      messages.map(({ tone, parts }) => [tone, plainText(parts)])
    ).toStrictEqual([
      ["done", "Canvas copied · paste with ⌘V in FigCraft"],
      ["warn", "This Figma page has no layers to copy"],
      [
        "error",
        "Couldn't run Figma's copy: press ⌘A ⌘C here, then ⌘V in FigCraft",
      ],
      [
        "error",
        "Couldn't run Figma's copy: press ⌘A ⌘C here, then ⌘V in FigCraft",
      ],
    ]);
  });
});

describe(canvasCopiedMessage, () => {
  it("counts the frames and what was left out", () => {
    // GIVEN one frame without warnings and three with one
    const copies = [
      { frames: 1, warnings: [] },
      { frames: 3, warnings: ["videos were left out"] },
    ];

    // WHEN writing the message for each on Windows
    const messages = copies.map(({ frames, warnings }) =>
      canvasCopiedMessage(frames, warnings, WINDOWS)
    );

    // THEN each counts its frames, and the second warns of what was left out
    expect(
      messages.map(({ tone, parts, details }) => [
        tone,
        plainText(parts),
        details,
      ])
    ).toStrictEqual([
      [
        "done",
        "Canvas copied, 1 frame · paste with Ctrl+V in FigCraft",
        undefined,
      ],
      [
        "warn",
        "Canvas copied, 3 frames · paste with Ctrl+V in FigCraft",
        ["Videos were left out"],
      ],
    ]);
  });
});
