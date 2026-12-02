import { describe, expect, it } from "@effect/vitest";

import {
  blendOf,
  faceStyle,
  isCollapsed,
  isTurned,
  fontWeightOf,
  radiusOf,
  scaleModeOf,
  borderDash,
  outlineStroke,
  sizeLimits,
  strokeFrom,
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
    const radius = radiusOf(style, 200, 100);

    // THEN each corner keeps its first value
    expect(radius).toStrictEqual({ tl: 4, tr: 20, br: 8, bl: 0 });
  });

  it("rounds a pill to half its height when its radii are infinite", () => {
    // GIVEN Tailwind's rounded-full, `calc(infinity * 1px)` as Chrome computes it
    const full = "3.35544e+07px";

    const style = {
      borderTopLeftRadius: full,
      borderTopRightRadius: full,
      borderBottomRightRadius: full,
      borderBottomLeftRadius: full,
    };

    // WHEN reading them for a 320×40 button
    const radius = radiusOf(style, 320, 40);

    // THEN every corner is half the height, as the browser scales them down
    expect(radius).toStrictEqual({ tl: 20, tr: 20, br: 20, bl: 20 });
  });

  it("scales overlapping radii down together", () => {
    // GIVEN a 30px and a 10px corner on the same 20px-tall side
    const style = {
      borderTopLeftRadius: "30px",
      borderTopRightRadius: "0px",
      borderBottomRightRadius: "0px",
      borderBottomLeftRadius: "10px",
    };

    // WHEN reading them for a 100×20 box
    const radius = radiusOf(style, 100, 20);

    // THEN both shrink by the same factor to fit the side
    expect(radius).toStrictEqual({ tl: 15, tr: 0, br: 0, bl: 5 });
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

describe(borderDash, () => {
  it("dashes thin borders 3 widths on, 2 off", () => {
    // GIVEN a 1px dashed border
    // WHEN reading its dash pattern
    // THEN dashes are 3px with 2px gaps
    expect(borderDash("dashed", 1)).toStrictEqual([3, 2]);
  });

  it("dashes thick borders 2 widths on, 1 off", () => {
    // GIVEN a 4px dashed border
    // WHEN reading its dash pattern
    // THEN dashes are 8px with 4px gaps
    expect(borderDash("dashed", 4)).toStrictEqual([8, 4]);
  });

  it("dots a border a width on, a width off", () => {
    // GIVEN a 2px dotted border
    // WHEN reading its dash pattern
    // THEN dots are 2px apart
    expect(borderDash("dotted", 2)).toStrictEqual([2, 2]);
  });

  it("draws other styles solid", () => {
    // GIVEN solid and double borders
    // WHEN reading their dash patterns
    // THEN there are none
    expect([borderDash("solid", 1), borderDash("double", 3)]).toStrictEqual([
      null,
      null,
    ]);
  });
});

describe(strokeFrom, () => {
  const grey = { r: 0.9, g: 0.9, b: 0.9, a: 1 };
  const none = { width: 0, color: null };

  it("keeps a lone top border a top line", () => {
    // GIVEN a 1px grey top border and no other sides
    const sides = [{ width: 1, color: grey }, none, none, none];

    // WHEN reading the stroke
    const stroke = strokeFrom(sides);

    // THEN only the top side has weight
    expect(stroke).toStrictEqual({
      color: grey,
      weight: 1,
      independent: true,
      weights: [1, 0, 0, 0],
    });
  });

  it("dashes the stroke for a dashed border", () => {
    // GIVEN a 1px dashed border on every side
    const sides = Array.from({ length: 4 }, () => ({
      width: 1,
      color: grey,
      style: "dashed",
    }));

    // WHEN reading the stroke
    const stroke = strokeFrom(sides);

    // THEN it is dashed
    expect(stroke?.dash).toStrictEqual([3, 2]);
  });

  it("is one weight all round for an even border", () => {
    // GIVEN a 2px border on every side
    const sides = Array.from({ length: 4 }, () => ({ width: 2, color: grey }));

    // WHEN reading the stroke
    const stroke = strokeFrom(sides);

    // THEN the sides aren't independent
    expect(stroke?.independent).toBeFalsy();
  });

  it("has no stroke when no side shows", () => {
    // GIVEN a transparent border
    const sides = Array.from({ length: 4 }, () => ({
      width: 1,
      color: { ...grey, a: 0 },
    }));

    // WHEN reading the stroke
    const stroke = strokeFrom(sides);

    // THEN there is none
    expect(stroke).toBeNull();
  });
});

describe("transformText capitalize", () => {
  it("capitalises words that start with an accented letter, and only their first letter", () => {
    // GIVEN words with accents, a diaeresis, a tilde and an apostrophe
    const text = "élan naïve ñandú don't";

    // WHEN capitalising it
    const shown = transformText(text, "capitalize");

    // THEN each word's first letter is uppercase and nothing inside a word is
    expect(shown).toBe("Élan Naïve Ñandú Don't");
  });
});

describe(isTurned, () => {
  it("tells rotation and skew from moves and scales", () => {
    // GIVEN no transform, a move, a scale, a 45° turn, a skew and a 3D turn about z
    const transforms = [
      "none",
      "matrix(1, 0, 0, 1, 20, 10)",
      "matrix(2, 0, 0, 2, 0, 0)",
      "matrix(0.707107, 0.707107, -0.707107, 0.707107, 0, 0)",
      "matrix(1, 0, 0.36397, 1, 0, 0)",
      "matrix3d(0.5, 0.866025, 0, 0, -0.866025, 0.5, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)",
    ];

    // WHEN checking each
    const turned = transforms.map(isTurned);

    // THEN only the turn, the skew and the 3D turn count
    expect(turned).toStrictEqual([false, false, false, true, true, true]);
  });
});

describe(isCollapsed, () => {
  it("finds transforms that squash the box to nothing", () => {
    // GIVEN scale(0), scale(0.5), a 3D scale(0) and no transform
    const transforms = [
      "matrix(0, 0, 0, 0, 0, 0)",
      "matrix(0.5, 0, 0, 0.5, 0, 0)",
      "matrix3d(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)",
      "none",
    ];

    // WHEN asking whether each collapses
    const collapsed = transforms.map(isCollapsed);

    // THEN only the zero scales do
    expect(collapsed).toStrictEqual([true, false, true, false]);
  });
});

describe(blendOf, () => {
  it("names an overlay blend as FigCraft does", () => {
    // GIVEN a grain texture blended with overlay
    // WHEN reading its blend mode
    // THEN it is OVERLAY
    expect(blendOf("overlay")).toBe("OVERLAY");
  });

  it("blends normally by default", () => {
    // GIVEN the default mix-blend-mode
    // WHEN reading its blend mode
    // THEN it is NORMAL
    expect(blendOf("normal")).toBe("NORMAL");
  });
});

describe(sizeLimits, () => {
  const box = {
    minWidth: "auto",
    maxWidth: "none",
    minHeight: "auto",
    maxHeight: "none",
    boxSizing: "border-box",
    paddingTop: "0px",
    paddingRight: "0px",
    paddingBottom: "0px",
    paddingLeft: "0px",
    borderTopWidth: "0px",
    borderRightWidth: "0px",
    borderBottomWidth: "0px",
    borderLeftWidth: "0px",
  };

  it("has no limits for an unlimited box", () => {
    // GIVEN a box with the default min and max sizes
    // WHEN reading its limits
    // THEN there are none
    expect(sizeLimits(box)).toBeNull();
  });

  it("reads pixel limits on the border box", () => {
    // GIVEN a border-box container capped at 640px and at least 200px tall
    const style = { ...box, maxWidth: "640px", minHeight: "200px" };

    // WHEN reading its limits
    // THEN those are its limits, the others unset
    expect(sizeLimits(style)).toStrictEqual({
      minW: null,
      maxW: 640,
      minH: 200,
      maxH: null,
    });
  });

  it("adds the padding and border to a content-box limit", () => {
    // GIVEN a content-box at most 100px wide with 10px padding and a 1px border each side
    const style = {
      ...box,
      boxSizing: "content-box",
      maxWidth: "100px",
      paddingLeft: "10px",
      paddingRight: "10px",
      borderLeftWidth: "1px",
      borderRightWidth: "1px",
    };

    // WHEN reading its limits
    // THEN the border box is at most 122px wide
    expect(sizeLimits(style)?.maxW).toBe(122);
  });

  it("leaves out limits relative to the parent", () => {
    // GIVEN percentage and calc() limits
    const style = { ...box, maxWidth: "100%", minWidth: "calc(50% - 8px)" };

    // WHEN reading its limits
    // THEN there are none
    expect(sizeLimits(style)).toBeNull();
  });

  it("draws limits at the element's scale", () => {
    // GIVEN a 200px minimum width drawn at half size
    const style = { ...box, minWidth: "200px" };

    // WHEN reading its limits at that scale
    // THEN the minimum is 100px
    expect(sizeLimits(style, 0.5)?.minW).toBe(100);
  });
});

describe(outlineStroke, () => {
  const black = { r: 0, g: 0, b: 0, a: 1 };

  it("strokes a solid outline outside the box", () => {
    // GIVEN a 2px solid outline
    const outline = { width: 2, color: black, style: "solid" };

    // WHEN reading its stroke
    // THEN it is a 2px stroke outside the box
    expect(outlineStroke(outline)).toStrictEqual({
      color: black,
      weight: 2,
      independent: false,
      weights: null,
      align: "OUTSIDE",
    });
  });

  it("dashes a dashed outline", () => {
    // GIVEN a 1px dashed outline
    const outline = { width: 1, color: black, style: "dashed" };

    // WHEN reading its stroke
    // THEN it is dashed like a border
    expect(outlineStroke(outline)?.dash).toStrictEqual([3, 2]);
  });

  it("has no stroke for no outline", () => {
    // GIVEN outlines turned off, without width, and transparent
    const outlines = [
      { width: 2, color: black, style: "none" },
      { width: 0, color: black, style: "solid" },
      { width: 2, color: null, style: "solid" },
    ];

    // WHEN reading their strokes
    // THEN there are none
    expect(outlines.map(outlineStroke)).toStrictEqual([null, null, null]);
  });
});
