import { snapNode } from "@/src/capture/model";
import type { SnapNode } from "@/src/capture/model";

/** Where a masked element's box sits, relative to its layer's parent. */
export interface MaskBox {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * An element's layer masked by `mask`: both in a frame that takes the element's box and place
 * (positioning, flow, grid cell, size limits, opacity and blend, which CSS applies to what the
 * mask leaves), the mask below the layer so it masks it, shadows and all, as CSS clips them.
 *
 * @param layer - The element's layer, relative to its parent; changed in place.
 * @param mask - The mask's shape, relative to the element's box; changed in place.
 * @param box - The element's box, relative to the same parent as `layer`.
 * @returns The frame holding both.
 */
export const maskedBy = (layer: SnapNode, mask: SnapNode, box: MaskBox) => {
  const frame = snapNode({
    name: layer.name,
    ...box,
    opacity: layer.opacity,
    blend: layer.blend,
    positioned: layer.positioned,
    grow: layer.grow,
    stretch: layer.stretch,
    gridAnchor: layer.gridAnchor,
    paintOrder: layer.paintOrder,
    limits: layer.limits,
    children: [mask, layer],
  });

  mask.mask = true;
  layer.x -= box.x;
  layer.y -= box.y;
  layer.opacity = 1;
  layer.blend = "NORMAL";
  layer.positioned = false;
  layer.grow = false;
  layer.stretch = false;
  layer.gridAnchor = null;
  layer.limits = null;

  return frame;
};
