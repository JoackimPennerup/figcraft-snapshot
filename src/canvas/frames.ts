import { styleOf } from "@/src/capture/dom";

const isDrawn = (el: Element) => {
  const { width, height } = el.getBoundingClientRect();
  const style = styleOf(el);

  return (
    width > 0 &&
    height > 0 &&
    style.display !== "none" &&
    style.visibility !== "hidden"
  );
};

/**
 * The frames on a canvas, from one of them: it and every drawn sibling, in page order. A design
 * tool that draws its canvas as HTML keeps its top-level frames side by side in one parent.
 *
 * @param frame - The frame the user picked.
 * @returns The frames to copy, `frame` alone when it sits in the page's body or root.
 */
export const canvasFrames = (frame: Element) => {
  const parent = frame.parentElement;
  const doc = frame.ownerDocument;

  if (
    parent === null ||
    parent === doc.body ||
    parent === doc.documentElement
  ) {
    return [frame];
  }

  return [...parent.children].filter(
    (sibling) => sibling === frame || isDrawn(sibling)
  );
};

/** Where a frame's box is drawn on screen. */
export interface DrawnBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
}

/**
 * Where each frame goes, in the units of its captured layer, keeping how they sit on the canvas
 * with the top-left one at 0, 0. The canvas may be zoomed: the first frame with a size gives the
 * zoom, its drawn width over its layer's.
 *
 * @param boxes - Each frame's box on screen.
 * @param widths - Each frame's layer width, unzoomed.
 * @returns Each frame's x and y.
 */
export const canvasPlaces = (
  boxes: readonly DrawnBox[],
  widths: readonly number[]
) => {
  const sized = boxes.findIndex(
    (box, i) => box.width > 0 && (widths[i] ?? 0) > 0
  );

  const zoom =
    sized === -1 ? 1 : (boxes[sized]?.width ?? 1) / (widths[sized] ?? 1);

  const left = Math.min(...boxes.map((box) => box.left));
  const top = Math.min(...boxes.map((box) => box.top));

  return boxes.map((box) => ({
    x: (box.left - left) / zoom,
    y: (box.top - top) / zoom,
  }));
};
