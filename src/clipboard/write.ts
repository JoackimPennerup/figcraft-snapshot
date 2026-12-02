import { toBase64 } from "@/src/clipboard/base64";
import { designClipboardHtml } from "@/src/clipboard/design-html";
import { debugError, debugStep } from "@/src/debug/debug";
import { formatBytes } from "@/src/debug/log";

/**
 * Put a `.fig` file on the clipboard the way FigCraft pastes design layers. The write starts at
 * once with the file still being built, so it happens while the click or key that asked for it
 * still counts as a user gesture.
 *
 * @param fig - the `.fig` file's bytes, while they are still being built
 */
export const writeFigToClipboard = async (fig: Promise<Uint8Array>) => {
  debugStep(
    "clipboard write started",
    `user activation ${"userActivation" in navigator ? String(navigator.userActivation.isActive) : "unknown"}, page focused ${String(document.hasFocus())}`
  );

  const html = fig.then((bytes) => {
    const text = designClipboardHtml(toBase64(bytes));
    debugStep("clipboard data ready", `${formatBytes(text.length)} of HTML`);

    return new Blob([text], { type: "text/html" });
  });

  try {
    await navigator.clipboard.write([new ClipboardItem({ "text/html": html })]);
    debugStep("clipboard written");
  } catch (error) {
    debugError("clipboard write refused", error);
    throw error;
  }
};

/** Puts a `.fig` file on the clipboard, its bytes possibly still being built. */
export type FigWrite = (fig: Promise<Uint8Array>) => Promise<void>;

/**
 * A clipboard write started now, for a `.fig` file handed over later. Safari allows a write only
 * while the handler of the click or key that asked for it runs, not after an `await`, so the
 * picker starts it there and the capture fills it. The first call hands its file to that write;
 * later calls start writes of their own.
 *
 * @returns the write, to call with the file
 */
export const startFigWrite = () => {
  const first = Promise.withResolvers<Uint8Array>();
  const started = writeFigToClipboard(first.promise);
  let handed = false;

  const write: FigWrite = async (fig) => {
    if (handed) {
      await writeFigToClipboard(fig);

      return;
    }

    handed = true;
    fig.then(first.resolve).catch(first.reject);
    await started;
  };

  return write;
};
