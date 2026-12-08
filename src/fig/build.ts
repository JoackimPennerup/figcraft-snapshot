import type { SnapNode } from "@/src/capture/model";
import { captureElement } from "@/src/capture/walk";
import type { Capture, FramePage, ReadFrame } from "@/src/capture/walk";
import type { ArchiveImage } from "@/src/fig/archive";
import { figArchive } from "@/src/fig/archive";
import { encodeCanvas } from "@/src/fig/canvas";
import { encodeMessage } from "@/src/fig/kiwi/encode";
import { encodeSchema, parseSchema } from "@/src/fig/kiwi/schema";
import type { Schema } from "@/src/fig/kiwi/schema";
import { nodeChanges } from "@/src/fig/node-changes";
import { FIG_SCHEMA_TEXT } from "@/src/fig/schema-text";

/** A built `.fig` file and what its capture left out. */
export interface FigFile {
  /** The `.fig` file's bytes. */
  readonly bytes: Uint8Array;
  /** What the capture left out, once each. */
  readonly warnings: readonly string[];
}

let schema: Schema | undefined;

const figSchema = () => {
  schema ??= parseSchema(FIG_SCHEMA_TEXT);

  return schema;
};

const figFile = async (
  roots: readonly SnapNode[],
  images: Iterable<ArchiveImage>,
  warnings: readonly string[],
  name: string
) => {
  const { changes, blobs } = nodeChanges(roots, name);

  const message = encodeMessage(figSchema(), "Message", {
    type: "NODE_CHANGES",
    sessionID: 0,
    nodeChanges: changes,
    blobs: blobs.map((bytes) => ({ bytes: new Uint8Array(bytes) })),
  });

  const canvas = await encodeCanvas(encodeSchema(figSchema()), message);

  return { bytes: figArchive(canvas, images, name), warnings };
};

/**
 * Capture `el` as a `.fig` file FigCraft imports with its layout: flex and grid as auto layout,
 * absolutely positioned elements as absolute layers, everything else at its measured place.
 *
 * @param el - the element to capture
 * @param name - the file and page name
 * @param readFrame - reads an iframe from another site, when the extension may
 * @returns the `.fig` file and the capture's warnings
 */
export const buildFig = async (
  el: Element,
  name: string,
  readFrame?: ReadFrame
) => {
  const { root, images, warnings } = await captureElement(el, readFrame);

  return await figFile([root], images.values(), warnings, name);
};

/**
 * A `.fig` file of layers captured in another site's iframe and sent back from it.
 *
 * @param page - the layers, images and warnings the frame sent
 * @param name - the file and page name
 * @returns the `.fig` file and the capture's warnings
 */
export const buildFigFromPage = async (page: FramePage, name: string) =>
  await figFile([page.root], page.images, page.warnings, name);

/** The space between pages laid out in a row. */
export const PAGE_GAP = 200;

/**
 * Where each of a row of layers starts, left to right with `gap` between them.
 *
 * @param widths - The layers' widths, in order.
 * @param gap - The space between two layers.
 * @returns Each layer's x.
 */
export const rowPositions = (widths: readonly number[], gap: number) => {
  let x = 0;

  return widths.map((width) => {
    const at = x;
    x += width + gap;

    return at;
  });
};

/** A captured page and the name its layer takes. */
export interface NamedCapture {
  readonly name: string;
  readonly capture: Capture;
}

/** A captured layer placed at the top level of a `.fig` file. */
export interface PlacedCapture extends NamedCapture {
  readonly x: number;
  readonly y: number;
}

/**
 * A `.fig` file holding several captures as top-level layers on one page, each at its place:
 * FigCraft pastes every top-level layer where it sits. Each keeps its name; an image several use
 * is stored once.
 *
 * @param layers - The captures and where each goes.
 * @param warnings - What was left out beyond what the captures' own warnings say.
 * @param name - The file and page name.
 * @returns The `.fig` file and every warning, once each.
 */
export const buildFigFromLayers = async (
  layers: readonly PlacedCapture[],
  warnings: readonly string[],
  name: string
) => {
  const roots = layers.map(({ name: layerName, capture, x, y }) => ({
    ...capture.root,
    name: layerName,
    x,
    y,
  }));

  const images = new Map<string, ArchiveImage>();

  for (const { capture } of layers) {
    for (const image of capture.images.values()) {
      images.set(image.hex, image);
    }
  }

  const all = new Set([
    ...layers.flatMap(({ capture }) => capture.warnings),
    ...warnings,
  ]);

  return await figFile(roots, images.values(), [...all], name);
};

/**
 * A `.fig` file holding several captured pages, side by side on one page, so they paste as a
 * row.
 *
 * @param pages - The pages, left to right.
 * @param warnings - What was left out beyond what the pages' own captures say.
 * @param name - The file and page name.
 * @returns The `.fig` file and every warning, once each.
 */
export const buildFigFromPages = async (
  pages: readonly NamedCapture[],
  warnings: readonly string[],
  name: string
) => {
  const xs = rowPositions(
    pages.map(({ capture }) => capture.root.w),
    PAGE_GAP
  );

  return await buildFigFromLayers(
    pages.map((page, i) => ({ ...page, x: xs[i] ?? 0, y: 0 })),
    warnings,
    name
  );
};
