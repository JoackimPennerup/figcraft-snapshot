import { cssColor } from "@/src/capture/color";
import { splitTopLevel } from "@/src/capture/gradient";
import type { Stroke } from "@/src/capture/model";

const COLOR_FUNCTION = /[a-z-]+\([^)]*\)/iu;

const ring = (shadow: string) => {
  const color = COLOR_FUNCTION.exec(shadow)?.[0];
  const rest = shadow.replace(COLOR_FUNCTION, " ");
  const inset = /\binset\b/u.test(rest);

  const [x = 0, y = 0, blur = 0, spread = 0] = (
    rest.match(/-?[\d.]+px/gu) ?? []
  ).map((length) => Number.parseFloat(length));

  const rgba = color === undefined ? null : cssColor(color);

  return x === 0 && y === 0 && blur === 0 && spread > 0 && rgba !== null
    ? { color: rgba, spread, inset }
    : null;
};

/**
 * The stroke a `box-shadow` draws when it only spreads, without offset or blur: the ring pages draw
 * borders with (Tailwind's `ring-*`, `inset 0 0 0 1px` outlines). Inset rings stroke inside the
 * box, others outside it; of several, the widest shows. Shadows that blur or move stay out.
 *
 * @param boxShadow - The computed `box-shadow`.
 * @returns The stroke, or `null` when no shadow is a ring.
 */
export const ringStroke = (boxShadow: string) => {
  if (boxShadow === "" || boxShadow === "none") {
    return null;
  }

  const [widest] = splitTopLevel(boxShadow)
    .map(ring)
    .filter((found) => found !== null)
    .toSorted((a, b) => b.spread - a.spread);

  return widest === undefined
    ? null
    : ({
        color: widest.color,
        weight: widest.spread,
        independent: false,
        weights: null,
        align: widest.inset ? "INSIDE" : "OUTSIDE",
      } satisfies Stroke);
};
