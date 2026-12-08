/** How Figma's own copy of the current page went. */
export type FigmaCopy = "copied" | "refused" | "empty" | "no-api";

interface FigmaPage {
  selection: readonly unknown[];
  readonly children: readonly unknown[];
}

interface FigmaScope {
  readonly figma?: { readonly currentPage?: FigmaPage };
}

const FIGMA_COPIES = new Set<unknown>(["copied", "refused", "empty", "no-api"]);

/**
 * Whether a message's answer is a `FigmaCopy`.
 *
 * @param value - What the background answered.
 * @returns Whether it is one of the outcomes.
 */
export const isFigmaCopy = (value: unknown): value is FigmaCopy =>
  FIGMA_COPIES.has(value);

/**
 * Copy every layer of Figma's current page with Figma's own copy: select them all through the
 * `figma` global Figma gives its page (not on view-only files), then run the browser's copy,
 * whose event Figma answers by writing those layers to the clipboard in its format, which
 * FigCraft pastes. Figma writes the clipboard while its copy event runs, so the selection goes
 * back as it was right after.
 *
 * Runs in Figma's page (the main world), serialized by `scripting.executeScript`: it may use
 * nothing from outside its own body.
 *
 * @returns How the copy went.
 */
export const copyFigmaPage = () => {
  // SAFETY: Figma's page may define `figma`; each field is read as optional.
  const page = (globalThis as typeof globalThis & FigmaScope).figma
    ?.currentPage;

  if (page === undefined) {
    return "no-api" satisfies FigmaCopy;
  }

  if (page.children.length === 0) {
    return "empty" satisfies FigmaCopy;
  }

  const before = page.selection;
  page.selection = page.children;

  try {
    // oxlint-disable-next-line typescript/no-deprecated
    return document.execCommand("copy")
      ? ("copied" satisfies FigmaCopy)
      : ("refused" satisfies FigmaCopy);
  } finally {
    page.selection = before;
  }
};
