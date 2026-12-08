import type { CanvasApp } from "@/src/canvas/apps";
import type { FigmaCopy } from "@/src/canvas/figma";

/** A key the bar draws as a key cap. */
export interface Key {
  readonly key: string;
}

/** A piece of a bar line: plain text, or a key. */
export type Part = string | Key;

/**
 * What a message says about the copy, which picks the bar's icon and colour: `busy` while it runs,
 * `done` once it is on the clipboard, `warn` when it is but something was left out or needs an
 * answer, `error` when it failed.
 */
export type Tone = "busy" | "done" | "warn" | "error";

/** A message for the bar. */
export interface BarMessage {
  /** Its icon and colour, or none for a question or a prompt. */
  readonly tone?: Tone;
  /** The line itself. */
  readonly parts: readonly Part[];
  /** The shortcuts that answer it, after the line. */
  readonly hints?: readonly Hint[];
  /** Lines under it, quieter: what was left out, or why it failed. */
  readonly details?: readonly string[];
  /** How far along the work is, from 0 to 1, drawn under the line. */
  readonly progress?: number;
}

/** One of the picker's shortcuts, as the bar lists them. */
export interface Hint {
  /** The keys, each drawn as a key cap. */
  readonly keys: readonly string[];
  /** What they do. */
  readonly label: string;
}

/**
 * A key cap for a bar line.
 *
 * @param name - The key's name or glyph, like `Esc` or `⌘V`.
 * @returns The part that draws it.
 */
export const key = (name: string) => ({ key: name }) satisfies Key;

/**
 * Whether a part of a bar line is a key.
 *
 * @param part - A part of a bar line.
 * @returns Whether it is a key rather than text.
 */
export const isKey = (part: Part): part is Key => typeof part !== "string";

/**
 * A bar line as plain text, keys and all, for logs and tests.
 *
 * @param parts - The line's parts.
 * @returns The text.
 */
export const plainText = (parts: readonly Part[]) =>
  parts.map((part) => (isKey(part) ? part.key : part)).join("");

/**
 * Whether the user agent is an Apple platform, where shortcuts use ⌘ instead of Ctrl.
 *
 * @param userAgent - The browser's user agent string.
 * @returns Whether it names a Mac, iPhone, iPad or iPod.
 */
export const isApple = (userAgent: string) =>
  /Mac|iPhone|iPad|iPod/u.test(userAgent);

/**
 * The paste shortcut on this platform.
 *
 * @param userAgent - The browser's user agent string.
 * @returns `⌘V` on Apple platforms, `Ctrl+V` elsewhere.
 */
export const pasteShortcut = (userAgent: string) =>
  isApple(userAgent) ? "⌘V" : "Ctrl+V";

/**
 * The picker's whole-page shortcut on this platform.
 *
 * @param userAgent - The browser's user agent string.
 * @returns `⌘↵` on Apple platforms, `Ctrl+↵` elsewhere.
 */
export const wholePageShortcut = (userAgent: string) =>
  isApple(userAgent) ? "⌘↵" : "Ctrl+↵";

/**
 * The picker's whole-site shortcut on this platform.
 *
 * @param userAgent - The browser's user agent string.
 * @returns `⌘⇧↵` on Apple platforms, `Ctrl+Shift+↵` elsewhere.
 */
export const wholeSiteShortcut = (userAgent: string) =>
  isApple(userAgent) ? "⌘⇧↵" : "Ctrl+Shift+↵";

const hint = (label: string, ...keys: readonly string[]) =>
  ({ keys, label }) satisfies Hint;

/**
 * The bar while picking: how to pick, and the shortcuts.
 *
 * @param userAgent - The browser's user agent string, for the modifier keys.
 * @returns The message for the bar.
 */
export const pickingMessage = (userAgent: string) =>
  ({
    parts: ["Hover an element"],
    hints: [
      hint("or click to copy", "↵"),
      hint("adjust", "↑", "↓", "←", "→"),
      hint("whole page", wholePageShortcut(userAgent)),
      hint("whole site", wholeSiteShortcut(userAgent)),
      hint("cancel", "Esc"),
    ],
  }) satisfies BarMessage;

const appName = (app: CanvasApp) => {
  switch (app) {
    case "figma": {
      return "Figma";
    }

    case "paper": {
      return "Paper";
    }

    default: {
      return app satisfies never;
    }
  }
};

/**
 * The bar's offer of a design app's whole canvas, when the picker opens on one.
 *
 * @param app - The design app.
 * @returns The message for the bar.
 */
export const canvasOfferMessage = (app: CanvasApp) =>
  ({
    parts: [`Copy the whole ${appName(app)} canvas?`],
    hints: [
      hint(
        app === "figma"
          ? "every layer on this page"
          : "then hover a frame to take every frame beside it",
        "↵"
      ),
      hint("pick something instead", "Esc"),
    ],
  }) satisfies BarMessage;

/** The bar while hovering a Paper frame, to copy it and every frame beside it. */
export const CANVAS_HOVER_MESSAGE = {
  parts: ["Hover a frame of the canvas"],
  hints: [
    hint("out to the frame", "↑"),
    hint("or click to copy it and every frame beside it", "↵"),
    hint("cancel", "Esc"),
  ],
} satisfies BarMessage;

/** The bar's message while the page scrolls through to reveal what only shows on scroll. */
export const REVEALING_MESSAGE = {
  tone: "busy",
  parts: ["Scrolling through the page to load all of it…"],
} satisfies BarMessage;

/** The bar's message while the copy retries with the now-allowed iframes. */
export const ALLOWED_MESSAGE = {
  tone: "busy",
  parts: ["Copying the page with its iframes…"],
} satisfies BarMessage;

const capitalised = (text: string) =>
  `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

const copied = (
  headline: string,
  warnings: readonly string[],
  userAgent: string
) =>
  ({
    tone: warnings.length === 0 ? "done" : "warn",
    parts: [
      `${headline} · paste with `,
      key(pasteShortcut(userAgent)),
      " in FigCraft",
    ],
    ...(warnings.length > 0 && { details: warnings.map(capitalised) }),
  }) satisfies BarMessage;

/**
 * The bar's message once the snapshot is on the clipboard, with each kind of thing the capture
 * left out on a line of its own.
 *
 * @param warnings - What the capture left out, one per kind.
 * @param userAgent - The browser's user agent string, for the paste shortcut.
 * @returns The message for the bar.
 */
export const copiedMessage = (warnings: readonly string[], userAgent: string) =>
  copied("Snapshot copied", warnings, userAgent);

const pagesCount = (pages: number) =>
  pages === 1 ? "1 page" : `${pages} pages`;

/**
 * The bar's message while a site copy is on a page.
 *
 * @param page - Which page it is on, counting from 1.
 * @param known - How many pages it knows of so far.
 * @param path - The page's path.
 * @returns The message for the bar.
 */
export const crawlingMessage = (page: number, known: number, path: string) => {
  const of = Math.max(page, known);

  return {
    tone: "busy",
    parts: [`Copying the site · page ${page} of ${of}`],
    hints: [hint("stop and keep what's copied", "Esc")],
    details: [path],
    progress: page / of,
  } satisfies BarMessage;
};

/**
 * The bar's message once a site copy is on the clipboard, with what was left out like
 * `copiedMessage`.
 *
 * @param pages - How many pages it holds.
 * @param warnings - What the copy left out, one per kind.
 * @param userAgent - The browser's user agent string, for the paste shortcut.
 * @returns The message for the bar.
 */
export const siteCopiedMessage = (
  pages: number,
  warnings: readonly string[],
  userAgent: string
) => copied(`Site copied, ${pagesCount(pages)}`, warnings, userAgent);

/**
 * The bar's message when a site copy is ready but the clipboard refused it, having lost the
 * focus or the gesture while the copy ran: a key press gives it both again.
 *
 * @param pages - How many pages the copy holds.
 * @returns The message for the bar.
 */
export const pressToCopyMessage = (pages: number) =>
  ({
    tone: "warn",
    parts: [`${pagesCount(pages)} ready, but the clipboard needs a key press`],
    hints: [hint("copy", "↵"), hint("drop them", "Esc")],
  }) satisfies BarMessage;

/**
 * The bar's message when the snapshot couldn't be copied.
 *
 * @param cause - What the copy failed with.
 * @returns The message for the bar, with the error's message under it.
 */
export const failedMessage = (cause: unknown) =>
  ({
    tone: "error",
    parts: ["Couldn't copy the snapshot"],
    details: [cause instanceof Error ? cause.message : String(cause)],
  }) satisfies BarMessage;

/** The bar's message when a copy left out iframes from other sites for lack of permission. */
export const OTHER_SITES_OFFER = {
  tone: "warn",
  parts: ["Copied without the iframes from other sites. Include them?"],
} satisfies BarMessage;

/** The bar while picking inside another site's iframe, whose own picker has the keys. */
export const FRAME_PICKING_MESSAGE = {
  parts: ["Picking inside the iframe"],
  hints: [hint("at its top to come back", "↑"), hint("cancel", "Esc")],
} satisfies BarMessage;

/** The bar when another site's iframe never answered, so nothing could be picked inside it. */
export const FRAME_SILENT_MESSAGE = {
  tone: "warn",
  parts: ["Couldn't pick inside this iframe"],
} satisfies BarMessage;

const selectAllShortcut = (userAgent: string) =>
  isApple(userAgent) ? "⌘A" : "Ctrl+A";

const copyShortcut = (userAgent: string) =>
  isApple(userAgent) ? "⌘C" : "Ctrl+C";

/**
 * The bar's message once Figma's own copy of the page ran, or what to do instead when it couldn't:
 * the `figma` global is missing on view-only files and now and then elsewhere, and the browser
 * may refuse the copy.
 *
 * @param copy - How Figma's copy went.
 * @param userAgent - The browser's user agent string, for the shortcuts.
 * @returns The message for the bar.
 */
export const figmaCopiedMessage = (copy: FigmaCopy, userAgent: string) => {
  switch (copy) {
    case "copied": {
      return copied("Canvas copied", [], userAgent);
    }

    case "empty": {
      return {
        tone: "warn",
        parts: ["This Figma page has no layers to copy"],
      } satisfies BarMessage;
    }

    case "no-api":
    case "refused": {
      return {
        tone: "error",
        parts: [
          "Couldn't run Figma's copy: press ",
          key(selectAllShortcut(userAgent)),
          " ",
          key(copyShortcut(userAgent)),
          " here, then ",
          key(pasteShortcut(userAgent)),
          " in FigCraft",
        ],
      } satisfies BarMessage;
    }

    default: {
      return copy satisfies never;
    }
  }
};

const framesCount = (frames: number) =>
  frames === 1 ? "1 frame" : `${frames} frames`;

/**
 * The bar's message once a canvas's frames are on the clipboard, with what was left out like
 * `copiedMessage`.
 *
 * @param frames - How many frames it holds.
 * @param warnings - What the copy left out, one per kind.
 * @param userAgent - The browser's user agent string, for the paste shortcut.
 * @returns The message for the bar.
 */
export const canvasCopiedMessage = (
  frames: number,
  warnings: readonly string[],
  userAgent: string
) => copied(`Canvas copied, ${framesCount(frames)}`, warnings, userAgent);
