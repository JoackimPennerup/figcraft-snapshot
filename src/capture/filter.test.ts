import { describe, expect, it } from "@effect/vitest";

import { filterEffects } from "@/src/capture/filter";

describe(filterEffects, () => {
  it("blurs the layer at twice the deviation CSS gives", () => {
    // GIVEN a 4px blur filter
    // WHEN reading its effects
    const { effects, leftOut } = filterEffects("blur(4px)", "none");

    // THEN it is an 8px layer blur
    expect(effects).toStrictEqual([{ type: "FOREGROUND_BLUR", radius: 8 }]);
    expect(leftOut).toBeFalsy();
  });

  it("blurs what is behind for a backdrop filter", () => {
    // GIVEN a frosted glass panel
    // WHEN reading its effects
    const { effects } = filterEffects("none", "blur(12px)");

    // THEN it is a background blur
    expect(effects).toStrictEqual([{ type: "BACKGROUND_BLUR", radius: 24 }]);
  });

  it("casts a drop shadow for drop-shadow()", () => {
    // GIVEN a drop-shadow filter
    // WHEN reading its effects
    const { effects } = filterEffects(
      "drop-shadow(rgba(0, 0, 0, 0.5) 2px 4px 6px)",
      "none"
    );

    // THEN it is a drop shadow that doesn't spread
    expect(effects).toStrictEqual([
      {
        type: "DROP_SHADOW",
        color: { r: 0, g: 0, b: 0, a: 0.5 },
        x: 2,
        y: 4,
        blur: 6,
        spread: 0,
      },
    ]);
  });

  it("says when a filter has no effect to become", () => {
    // GIVEN a blur with a colour change
    // WHEN reading its effects
    const { effects, leftOut } = filterEffects(
      "grayscale(1) blur(2px)",
      "none"
    );

    // THEN the blur stays and the rest is left out
    expect(effects).toStrictEqual([{ type: "FOREGROUND_BLUR", radius: 4 }]);
    expect(leftOut).toBeTruthy();
  });

  it("makes nothing of a zero blur", () => {
    // GIVEN a blur animated down to 0
    // WHEN reading its effects
    const { effects, leftOut } = filterEffects("blur(0px)", "none");

    // THEN there are none
    expect(effects).toStrictEqual([]);
    expect(leftOut).toBeFalsy();
  });
});
