/** The picker asks the background to run Figma's own copy of the current page in the tab. */
export interface CanvasMessage {
  readonly type: "copy-figma-page";
}

/**
 * Whether a runtime message is a `CanvasMessage`.
 *
 * @param message - Any runtime message.
 * @returns Whether it asks for Figma's copy.
 */
export const isCanvasMessage = (message: unknown): message is CanvasMessage =>
  typeof message === "object" &&
  message !== null &&
  "type" in message &&
  message.type === "copy-figma-page";
