import { toBase64 } from "@/src/clipboard/base64";
import { designClipboardHtml } from "@/src/clipboard/design-html";

/**
 * Put a `.fig` file on the clipboard the way FigCraft pastes design layers. The write starts at
 * once with the file still being built, so it happens while the click or key that asked for it
 * still counts as a user gesture.
 */
export const writeFigToClipboard = async (
  fig: Promise<Uint8Array>
): Promise<void> => {
  const html = fig.then(
    (bytes) =>
      new Blob([designClipboardHtml(toBase64(bytes))], { type: "text/html" })
  );
  await navigator.clipboard.write([new ClipboardItem({ "text/html": html })]);
};
