import type { AgentFig, CaptureCall } from "@/src/agent/protocol";
import { buildFigFromCanvas } from "@/src/canvas/capture";
import { revealPage } from "@/src/capture/reveal";
import { layerName } from "@/src/capture/walk";
import { toBase64 } from "@/src/clipboard/base64";
import { debugStep } from "@/src/debug/debug";
import { buildFig, buildFigFromPages } from "@/src/fig/build";
import { frameReader } from "@/src/frames/read";
import { isWholePage } from "@/src/picker/target";
import { crawlSite } from "@/src/site/crawl";
import type { CrawlProgress } from "@/src/site/crawl";

const find = (doc: Document, selector: string) => {
  const el = doc.querySelector(selector);

  if (el === null) {
    throw new Error(`nothing on ${doc.location.href} matches ${selector}`);
  }

  return el;
};

const asFig = (
  built: { readonly bytes: Uint8Array; readonly warnings: readonly string[] },
  name: string,
  count: number
) =>
  ({
    fig: toBase64(built.bytes),
    name,
    warnings: built.warnings,
    count,
  }) satisfies AgentFig;

/**
 * Run an agent's capture in this page, like the picker would: an element, or the whole page
 * scrolled through first; the whole site, crawled from here; or every frame of a canvas.
 *
 * @param call - The capture to run.
 * @returns The `.fig` file in base64, with its name, warnings and top-level layer count.
 */
export const captureForAgent = async (call: CaptureCall) => {
  const readFrame = await frameReader();

  switch (call.tool) {
    case "capture": {
      const el =
        call.selector === undefined
          ? document.documentElement
          : find(document, call.selector);

      if (isWholePage(el)) {
        await revealPage(window);
      }

      return asFig(
        await buildFig(el, layerName(el), readFrame),
        layerName(el),
        1
      );
    }

    case "capture_site": {
      const { pages, warnings } = await crawlSite(window, {
        ...(readFrame && { readFrame }),
        signal: new AbortController().signal,
        progress: ({ path }: CrawlProgress) => {
          debugStep("agent site copy", path);
        },
      });

      const name = layerName(document.documentElement);

      return asFig(
        await buildFigFromPages(pages, warnings, name),
        name,
        pages.length
      );
    }

    case "capture_canvas": {
      const built = await buildFigFromCanvas(
        find(document, call.selector),
        readFrame
      );

      return asFig(built, layerName(document.documentElement), built.frames);
    }

    default: {
      return call satisfies never;
    }
  }
};
