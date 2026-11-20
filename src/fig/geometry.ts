/** A 2D affine `[a, b, c, d, e, f]`: x' = a·x + c·y + e, y' = b·x + d·y + f. */
export type Affine = readonly [number, number, number, number, number, number];

export const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];

/** The inverse of `m`, or the identity when `m` can't be inverted. */
export const invertAffine = ([a, b, c, d, e, f]: Affine): Affine => {
  const det = a * d - b * c;
  if (Math.abs(det) < 1e-12) {
    return IDENTITY;
  }
  return [
    d / det,
    -b / det,
    -c / det,
    a / det,
    (c * f - d * e) / det,
    (b * e - a * f) / det,
  ];
};

/** The gradient handle affine from its start point, its direction and its perpendicular. */
const handles = (
  start: readonly [number, number],
  along: readonly [number, number],
  across: readonly [number, number]
): Affine => {
  const [ax, ay] = along;
  const [cx, cy] = across;
  return [
    ax,
    ay,
    cx,
    cy,
    start[0] - 0.5 * (ax + cx),
    start[1] - 0.5 * (ay + cy),
  ];
};

/**
 * The paint transform for a CSS linear gradient at `deg` (0 = to top, 90 = to right): the inverse
 * of its handle affine, running from the box edge the gradient starts at to the opposite one.
 */
export const linearGradientTransform = (deg: number): Affine => {
  const angle = (deg * Math.PI) / 180;
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const start = [0.5 - sin / 2, 0.5 + cos / 2] as const;
  const end = [0.5 + sin / 2, 0.5 - cos / 2] as const;
  return invertAffine(
    handles(start, [end[0] - start[0], end[1] - start[1]], [cos, sin])
  );
};

/** The paint transform for a radial gradient centred in the box and reaching its edges. */
export const radialGradientTransform = (): Affine => {
  const centre = 0.5;
  const radius = 0.5;
  const ax = 2 * radius;
  const cy = 2 * radius;
  return invertAffine([ax, 0, 0, cy, centre - 0.5 * ax, centre - 0.5 * cy]);
};
