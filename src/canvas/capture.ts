import { canvasFrames, canvasPlaces } from "@/src/canvas/frames";
import { captureElement, layerName } from "@/src/capture/walk";
import type { Capture, ReadFrame } from "@/src/capture/walk";
import { buildFigFromLayers } from "@/src/fig/build";

const captureEach = async (
  frames: readonly Element[],
  readFrame: ReadFrame | undefined
) => {
  const captures: Capture[] = [];

  for (const frame of frames) {
    // oxlint-disable-next-line no-await-in-loop -- one frame at a time: a capture restyles what it walks
    captures.push(await captureElement(frame, readFrame));
  }

  return captures;
};

/**
 * A `.fig` file of every frame on a canvas drawn as HTML: `frame` and every drawn frame beside it,
 * each a top-level layer where it sits, the canvas's zoom undone.
 *
 * @param frame - One frame on the canvas.
 * @param readFrame - Reads an iframe from another site, when the extension may.
 * @returns The `.fig` file, its warnings, and how many frames it holds.
 */
export const buildFigFromCanvas = async (
  frame: Element,
  readFrame: ReadFrame | undefined
) => {
  const frames = canvasFrames(frame);
  const boxes = frames.map((el) => el.getBoundingClientRect());
  const captures = await captureEach(frames, readFrame);

  const places = canvasPlaces(
    boxes,
    captures.map(({ root }) => root.w)
  );

  const built = await buildFigFromLayers(
    captures.map((capture, i) => ({
      name: frames[i] === undefined ? "Frame" : layerName(frames[i]),
      capture,
      x: places[i]?.x ?? 0,
      y: places[i]?.y ?? 0,
    })),
    [],
    layerName(frame.ownerDocument.documentElement)
  );

  return { ...built, frames: frames.length };
};
