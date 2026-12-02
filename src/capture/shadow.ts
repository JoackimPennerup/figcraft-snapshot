import { cssColor } from "@/src/capture/color";
import { splitTopLevel } from "@/src/capture/gradient";
import type { Effect, Rgba, Stroke } from "@/src/capture/model";

const COLOR_FUNCTION = /[a-z-]+\([^)]*\)/iu;

interface Shadow {
  readonly color: Rgba;
  readonly x: number;
  readonly y: number;
  readonly blur: number;
  readonly spread: number;
  readonly inset: boolean;
}

const parse = (shadow: string) => {
  const color = COLOR_FUNCTION.exec(shadow)?.[0];
  const rest = shadow.replace(COLOR_FUNCTION, " ");

  const [x = 0, y = 0, blur = 0, spread = 0] = (
    rest.match(/-?[\d.]+px/gu) ?? []
  ).map((length) => Number.parseFloat(length));

  const rgba = color === undefined ? null : cssColor(color);

  return rgba === null
    ? null
    : ({
        color: rgba,
        x,
        y,
        blur,
        spread,
        inset: /\binset\b/u.test(rest),
      } satisfies Shadow);
};

const shadowsOf = (boxShadow: string) =>
  boxShadow === "" || boxShadow === "none"
    ? []
    : splitTopLevel(boxShadow)
        .map(parse)
        .filter((shadow) => shadow !== null);

const isRing = (shadow: Shadow) =>
  shadow.x === 0 && shadow.y === 0 && shadow.blur === 0 && shadow.spread > 0;

/**
 * The stroke a `box-shadow` draws when it only spreads, without offset or blur: the ring pages draw
 * borders with (Tailwind's `ring-*`, `inset 0 0 0 1px` outlines). Inset rings stroke inside the
 * box, others outside it; of several, the widest shows. Shadows that blur or move stay out.
 *
 * @param boxShadow - The computed `box-shadow`.
 * @returns The stroke, or `null` when no shadow is a ring.
 */
export const ringStroke = (boxShadow: string) => {
  const [widest] = shadowsOf(boxShadow)
    .filter(isRing)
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

/**
 * The shadows a `box-shadow` casts, in CSS's order (the first on top), as drop and inner shadows.
 * Shadows that show nothing (transparent, or neither offset, blurred nor spread) are left out, and
 * so are rings when they became the layer's stroke.
 *
 * @param boxShadow - The computed `box-shadow`.
 * @param ringsStroked - Whether the rings became the layer's stroke (`ringStroke`).
 * @returns The shadows.
 */
export const shadowEffects = (boxShadow: string, ringsStroked: boolean) =>
  shadowsOf(boxShadow)
    .filter((shadow) => !(ringsStroked && isRing(shadow)))
    .filter(
      (shadow) =>
        shadow.x !== 0 ||
        shadow.y !== 0 ||
        shadow.blur > 0 ||
        shadow.spread !== 0
    )
    .map(
      (shadow) =>
        ({
          type: shadow.inset ? "INNER_SHADOW" : "DROP_SHADOW",
          color: shadow.color,
          x: shadow.x,
          y: shadow.y,
          blur: shadow.blur,
          spread: shadow.spread,
        }) satisfies Effect
    );
