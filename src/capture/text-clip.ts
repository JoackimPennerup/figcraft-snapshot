import type { Paint, SnapNode } from "@/src/capture/model";
import type { Affine } from "@/src/fig/geometry";

/** The parts of a computed style that clip the background to the text. */
export type TextClipStyle = Pick<CSSStyleDeclaration, "backgroundClip"> & {
  readonly webkitBackgroundClip?: string;
};

/**
 * Whether the element paints its background only inside its text (`background-clip: text`), the
 * way gradient headings are made.
 *
 * @param style - The element's computed style.
 * @returns Whether the background is clipped to the text.
 */
export const clipsToText = (style: TextClipStyle) =>
  [style.backgroundClip, style.webkitBackgroundClip ?? ""].some((clip) =>
    /(?:^|[\s,])text(?:$|[\s,])/u.test(clip)
  );

const compose = (
  [a, b, c, d, e, f]: Affine,
  [ma, mb, mc, md, me, mf]: Affine
) =>
  [
    a * ma + c * mb,
    b * ma + d * mb,
    a * mc + c * md,
    b * mc + d * md,
    a * me + c * mf + e,
    b * me + d * mf + f,
  ] satisfies Affine;

/** A box inside the clipping element, relative to it. */
export interface InnerBox {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * A paint of the clipping element's box redrawn on `box` inside it, so the gradient or image runs
 * on across the layers as it does across the element: paint transforms map the layer's unit box
 * to the paint's, so `box`'s unit box goes through the element's first. Solid paints and images
 * that fit by scale mode alone stay as they are.
 *
 * @param paint - A paint on the element's box.
 * @param box - The inner layer's box, relative to the element.
 * @param size - The element's size.
 * @returns The paint for the inner layer.
 */
export const paintInBox = (
  paint: Paint,
  box: InnerBox,
  size: { readonly w: number; readonly h: number }
) => {
  if (paint.type === "SOLID" || (paint.type === "IMAGE" && !paint.transform)) {
    return paint;
  }

  const w = Math.max(size.w, 1e-6);
  const h = Math.max(size.h, 1e-6);
  const inner: Affine = [box.w / w, 0, 0, box.h / h, box.x / w, box.y / h];

  return {
    ...paint,
    transform: compose(paint.transform ?? [1, 0, 0, 1, 0, 0], inner),
  } satisfies Paint;
};

/**
 * Fills the text layers among `nodes` and their descendants with the clipping element's paints,
 * each mapped onto the layer's box. Only text whose own fill is transparent shows the background:
 * a visible fill paints over it.
 *
 * @param nodes - The element's layers, relative to it; changed in place.
 * @param paints - The element's background paints, on its box.
 * @param size - The element's size.
 * @param left - How far right of the element's left edge `nodes` sit.
 * @param top - How far below the element's top edge `nodes` sit.
 */
export const fillTextWith = (
  nodes: readonly SnapNode[],
  paints: readonly Paint[],
  size: { readonly w: number; readonly h: number },
  left = 0,
  top = 0
) => {
  for (const node of nodes) {
    const x = left + node.x;
    const y = top + node.y;

    if (node.kind === "TEXT" && node.text?.color.a === 0) {
      node.fills = paints.map((paint) =>
        paintInBox(paint, { x, y, w: node.w, h: node.h }, size)
      );
    }

    fillTextWith(node.children, paints, size, x, y);
  }
};
