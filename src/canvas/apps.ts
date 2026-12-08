/** A design app whose canvas the picker offers to copy whole when it opens there. */
export type CanvasApp = "figma" | "paper";

const FIGMA_HOSTS = new Set(["www.figma.com", "figma.com"]);

const FIGMA_FILE = /^\/(?:design|file)\//u;

/**
 * The design app open at `url`: a Figma design file, or Paper's editor.
 *
 * @param url - The page's address.
 * @returns `figma`, `paper`, or `null` on any other page.
 */
export const canvasAppAt = (url: URL) => {
  if (FIGMA_HOSTS.has(url.hostname) && FIGMA_FILE.test(url.pathname)) {
    return "figma" satisfies CanvasApp;
  }

  if (url.hostname === "app.paper.design") {
    return "paper" satisfies CanvasApp;
  }

  return null;
};
