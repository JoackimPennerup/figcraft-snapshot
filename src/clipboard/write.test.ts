// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "@effect/vitest";

import { startFigWrite } from "@/src/clipboard/write";

const stubClipboard = () => {
  const items: ClipboardItem[] = [];

  const write = vi.fn<(written: ClipboardItem[]) => Promise<void>>(
    async (written) => {
      items.push(...written);
      await Promise.all(
        written.map(async (item) => await item.getType("text/html"))
      );
    }
  );

  vi.stubGlobal("navigator", { clipboard: { write } });

  return { items, write };
};

describe(startFigWrite, () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("starts the clipboard write before the file is handed over", () => {
    // GIVEN a clipboard
    const { write } = stubClipboard();

    // WHEN a write is started without a file yet
    startFigWrite();

    // THEN the clipboard was already asked to write
    expect(write).toHaveBeenCalledOnce();
  });

  it("puts the file handed over later on the clipboard", async () => {
    // GIVEN a write started before the file exists
    const { items } = stubClipboard();
    const writeFig = startFigWrite();

    // WHEN the file is handed over
    await writeFig(Promise.resolve(new TextEncoder().encode("fig-kiwi")));

    // THEN the clipboard holds it as FigCraft's design HTML
    const blob = await items[0]?.getType("text/html");
    const html = await blob?.text();
    expect(html).toContain("(figma)ZmlnLWtpd2k=(/figma)");
  });

  it("starts a new write for a second file", async () => {
    // GIVEN a write whose started write already took a file
    const { write } = stubClipboard();
    const writeFig = startFigWrite();
    await writeFig(Promise.resolve(new Uint8Array([1])));

    // WHEN another file is written
    await writeFig(Promise.resolve(new Uint8Array([2])));

    // THEN it went through a write of its own
    expect(write).toHaveBeenCalledTimes(2);
  });
});
