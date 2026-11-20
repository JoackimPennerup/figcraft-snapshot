import { describe, expect, it } from "@effect/vitest";

import {
  backgroundUrl,
  directionAngle,
  functionArguments,
  gradientPaint,
  hasGradient,
  parseStops,
  splitTopLevel,
} from "@/src/capture/gradient";
import type { ResolveColor } from "@/src/capture/gradient";
import type { Rgba } from "@/src/capture/model";
import {
  linearGradientTransform,
  radialGradientTransform,
} from "@/src/fig/geometry";

const COLORS: Readonly<Record<string, Rgba>> = {
  red: { r: 1, g: 0, b: 0, a: 1 },
  lime: { r: 0, g: 1, b: 0, a: 1 },
  blue: { r: 0, g: 0, b: 1, a: 1 },
};

/** Resolves the three names above, as the canvas would. */
const resolve: ResolveColor = (css) => COLORS[css] ?? null;

describe(functionArguments, () => {
  it("returns the arguments with nested parentheses kept", () => {
    // GIVEN a gradient with an rgb() stop
    const css = "linear-gradient(90deg, rgb(1, 2, 3), red)";

    // WHEN reading its arguments
    const args = functionArguments(css, "linear-gradient");

    // THEN the inner parentheses are part of them
    expect(args).toBe("90deg, rgb(1, 2, 3), red");
  });
});

describe(splitTopLevel, () => {
  it("splits at commas outside parentheses", () => {
    // GIVEN a list with commas inside a function
    const list = "90deg, rgb(1, 2, 3) 10%, red";

    // WHEN splitting it
    const parts = splitTopLevel(list);

    // THEN rgb() stays whole
    expect(parts).toStrictEqual(["90deg", "rgb(1, 2, 3) 10%", "red"]);
  });
});

describe(parseStops, () => {
  it("spreads stops without a position evenly and sorts them", () => {
    // GIVEN three stops, the last placed before the second
    const parts = ["red", "lime", "blue 25%"];

    // WHEN parsing them
    const stops = parseStops(parts, resolve);

    // THEN unplaced stops spread over 0 to 1 and all sort by position
    expect(stops?.map(({ position }) => position)).toStrictEqual([
      0, 0.25, 0.5,
    ]);
  });

  it("needs two colours it can resolve", () => {
    // GIVEN one known colour and one unknown
    const parts = ["red", "nonsense"];

    // WHEN parsing them
    const stops = parseStops(parts, resolve);

    // THEN there is no gradient
    expect(stops).toBeNull();
  });
});

describe(directionAngle, () => {
  it("turns `to` directions into degrees clockwise from the top", () => {
    // GIVEN sides and corners
    const directions = [
      "to top",
      "to right",
      "to bottom left",
      "to top right",
      "sideways",
    ];

    // WHEN reading their angles
    const angles = directions.map(directionAngle);

    // THEN corners sit between their sides, and anything else points down
    expect(angles).toStrictEqual([0, 90, 225, 45, 180]);
  });
});

describe(gradientPaint, () => {
  it("makes a linear gradient paint at the CSS angle", () => {
    // GIVEN a 45° linear gradient
    const css = "linear-gradient(45deg, red, blue)";

    // WHEN making its paint
    const paint = gradientPaint(css, resolve);

    // THEN it is linear, with that angle's transform
    expect(paint).toMatchObject({
      type: "GRADIENT_LINEAR",
      transform: linearGradientTransform(45),
    });
  });

  it("makes a radial gradient paint, ignoring its shape and position", () => {
    // GIVEN a circle gradient at the centre
    const css = "radial-gradient(circle at center, red 0%, blue 100%)";

    // WHEN making its paint
    const paint = gradientPaint(css, resolve);

    // THEN it is radial, filling the box
    expect(paint).toMatchObject({
      type: "GRADIENT_RADIAL",
      transform: radialGradientTransform(),
    });
  });
});

describe(backgroundUrl, () => {
  it("reads a quoted or bare url()", () => {
    // GIVEN background images with and without quotes
    const images = ['url("a.png")', "url(b.png)", "none"];

    // WHEN reading their URLs
    const urls = images.map(backgroundUrl);

    // THEN quotes are dropped and none has no URL
    expect(urls).toStrictEqual(["a.png", "b.png", null]);
  });
});

describe(hasGradient, () => {
  it("is true for gradients only", () => {
    // GIVEN a gradient and an image
    const images = ["linear-gradient(red, blue)", 'url("a.png")'];

    // WHEN checking each for a gradient
    const found = images.map(hasGradient);

    // THEN only the first has one
    expect(found).toStrictEqual([true, false]);
  });
});
