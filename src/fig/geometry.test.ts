import { describe, expect, it } from "@effect/vitest";

import type { Affine } from "@/src/fig/geometry";
import {
  IDENTITY,
  invertAffine,
  linearGradientTransform,
  radialGradientTransform,
} from "@/src/fig/geometry";

/** Rounded, with -0 as 0, so matrices compare by value. */
const tidy = (m: Affine): number[] =>
  m.map((value) => Math.round(value * 1e9) / 1e9 + 0);

describe(invertAffine, () => {
  it("undoes the matrix it inverts", () => {
    // GIVEN a matrix that scales, shears and moves
    const m: Affine = [2, 0.5, -1, 3, 10, -4];

    // WHEN inverting it twice
    const back = invertAffine(invertAffine(m));

    // THEN it is the matrix again
    expect(tidy(back)).toStrictEqual(tidy(m));
  });

  it("falls back to the identity for a matrix with no inverse", () => {
    // GIVEN a matrix that collapses everything onto a line
    const m: Affine = [1, 2, 2, 4, 0, 0];

    // WHEN inverting it
    const inverse = invertAffine(m);

    // THEN it is the identity
    expect(inverse).toStrictEqual(IDENTITY);
  });
});

describe(radialGradientTransform, () => {
  it("is the identity: the gradient fills the unit box from its centre", () => {
    // GIVEN a radial gradient

    // WHEN computing its paint transform
    const transform = radialGradientTransform();

    // THEN no change of axes is needed
    expect(tidy(transform)).toStrictEqual([...IDENTITY]);
  });
});

describe(linearGradientTransform, () => {
  it("turns a quarter for a quarter turn of the gradient", () => {
    // GIVEN a gradient to the bottom (180°) and one to the left (270°)
    const [down, left] = [
      linearGradientTransform(180),
      linearGradientTransform(270),
    ];

    // WHEN comparing their linear parts
    const linear = [tidy(down).slice(0, 4), tidy(left).slice(0, 4)];

    // THEN they are a quarter turn apart
    expect(linear).toStrictEqual([
      [0, -1, 1, 0],
      [-1, 0, 0, -1],
    ]);
  });
});
