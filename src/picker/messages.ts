/** The paste shortcut on this platform. */
export const pasteShortcut = (userAgent: string): string =>
  /Mac|iPhone|iPad|iPod/u.test(userAgent) ? "⌘V" : "Ctrl+V";

/** The bar's message once the snapshot is on the clipboard. */
export const copiedMessage = (
  warnings: readonly string[],
  userAgent: string
): string => {
  const copied = `Snapshot copied — press ${pasteShortcut(userAgent)} in FigCraft`;
  if (warnings.length === 0) {
    return copied;
  }
  return `${copied} (${warnings.length} ${warnings.length === 1 ? "thing" : "things"} left out)`;
};

/** The bar's message when the snapshot couldn't be copied. */
export const failedMessage = (error: unknown): string =>
  `Couldn't copy the snapshot: ${error instanceof Error ? error.message : String(error)}`;
