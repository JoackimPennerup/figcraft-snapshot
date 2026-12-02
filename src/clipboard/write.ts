import { toBase64 } from "@/src/clipboard/base64";
import { designClipboardHtml } from "@/src/clipboard/design-html";

/**
 * Put a `.fig` file on the clipboard the way FigCraft pastes design layers. The write starts at
 * once with the file still being built, so it happens while the click or key that asked for it
 * still counts as a user gesture.
 *
 * @param fig - the `.fig` file's bytes, while they are still being built
 */
export const writeFigToClipboard = async (fig: Promise<Uint8Array>) => {
  const html = fig.then(
    (bytes) =>
      new Blob([designClipboardHtml(toBase64(bytes))], { type: "text/html" })
  );

  await navigator.clipboard.write([new ClipboardItem({ "text/html": html })]);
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
