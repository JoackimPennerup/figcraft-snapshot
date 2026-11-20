import { describe, expect, it } from "@effect/vitest";

import {
  faceStyle,
  fontWeightOf,
  radiusOf,
  scaleModeOf,
  textAlignOf,
  transformText,
} from "@/src/capture/style";

describe(faceStyle, () => {
  it("names faces by weight, adding Italic", () => {
    // GIVEN weights with and without italics
    const faces: [number, boolean][] = [
      [400, false],
      [400, true],
      [650, false],
      [700, true],
    ];

    // WHEN naming their faces
    const names = faces.map(([weight, italic]) => faceStyle(weight, italic));

    // THEN weights round to the nearest hundred
    expect(names).toStrictEqual(["Regular", "Italic", "Bold", "Bold Italic"]);
  });
});

describe(fontWeightOf, () => {
  it("reads keywords and numbers", () => {
    // GIVEN computed font weights
    const weights = ["bold", "normal", "300", "oops"];

    // WHEN reading them
    const numbers = weights.map(fontWeightOf);

    // THEN unknown values fall back to 400
    expect(numbers).toStrictEqual([700, 400, 300, 400]);
  });
});

describe(radiusOf, () => {
  it("reads pixel radii and resolves percentages against the width", () => {
    // GIVEN corners in px and %, one elliptical
    const style = {
      borderTopLeftRadius: "4px",
      borderTopRightRadius: "10%",
      borderBottomRightRadius: "8px 2px",
      borderBottomLeftRadius: "0px",
    };

    // WHEN reading them for a 200px-wide box
    const radius = radiusOf(style, 200);

    // THEN each corner keeps its first value
    expect(radius).toStrictEqual({ tl: 4, tr: 20, br: 8, bl: 0 });
  });
});

describe(scaleModeOf, () => {
  it("maps object-fit to image scale modes", () => {
    // GIVEN object-fit values
    const fits = ["contain", "fill", "cover", "none"];

    // WHEN mapping them
    const modes = fits.map(scaleModeOf);

    // THEN cover and the rest fill
    expect(modes).toStrictEqual(["FIT", "STRETCH", "FILL", "FILL"]);
  });
});

describe(textAlignOf, () => {
  it("maps text-align, with end as right", () => {
    // GIVEN text-align values
    const aligns = ["center", "end", "justify", "start"];

    // WHEN mapping them
    const mapped = aligns.map(textAlignOf);

    // THEN start falls back to left
    expect(mapped).toStrictEqual(["CENTER", "RIGHT", "JUSTIFIED", "LEFT"]);
  });
});

describe(transformText, () => {
  it("applies text-transform as the browser shows it", () => {
    // GIVEN a phrase
    const text = "hello wide world";

    // WHEN transforming it each way
    const shown = ["uppercase", "capitalize", "none"].map((how) =>
      transformText(text, how)
    );

    // THEN capitalize raises each word's first letter
    expect(shown).toStrictEqual([
      "HELLO WIDE WORLD",
      "Hello Wide World",
      "hello wide world",
    ]);
  });
});
