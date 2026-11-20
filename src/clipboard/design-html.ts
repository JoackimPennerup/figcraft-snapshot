/**
 * FigCraft pastes design layers from clipboard HTML that holds a base64 `.fig` canvas between
 * these markers (`CLIP_OPEN` / `CLIP_CLOSE` in figcraft's `crates/engine/src/cmd/edit/clipboard.rs`).
 */
export const CLIP_OPEN = "(figma)";
export const CLIP_CLOSE = "(/figma)";

/** Clipboard `text/html` carrying `canvas` (base64 `.fig` canvas bytes) for FigCraft to paste. */
export const designClipboardHtml = (canvas: string): string =>
  `<meta charset="utf-8"><span data-buffer="<!--${CLIP_OPEN}${canvas}${CLIP_CLOSE}-->"></span>`;
