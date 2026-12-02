import { describe, expect, it } from "@effect/vitest";

import { ringStroke, shadowEffects } from "@/src/capture/shadow";

describe(ringStroke, () => {
  it("strokes inside the box for an inset spread-only shadow", () => {
    // GIVEN the inset 1px shadow a button outlines itself with
    const shadow = "rgb(115, 3, 148) 0px 0px 0px 1px inset";

    // WHEN reading its stroke
    // THEN it is a 1px purple stroke inside the box
    expect(ringStroke(shadow)).toMatchObject({
      color: { r: 115 / 255, g: 3 / 255, b: 148 / 255, a: 1 },
      weight: 1,
      align: "INSIDE",
    });
  });

  it("strokes outside the box for the widest of Tailwind's ring shadows", () => {
    // GIVEN a ring's offset shadow, the ring itself and an empty shadow
    const shadow =
      "rgb(255, 255, 255) 0px 0px 0px 0px, rgb(59, 130, 246) 0px 0px 0px 2px, rgba(0, 0, 0, 0) 0px 0px 0px 0px";

    // WHEN reading its stroke
    // THEN it is the blue 2px ring, outside the box
    expect(ringStroke(shadow)).toMatchObject({ weight: 2, align: "OUTSIDE" });
  });

  it("leaves shadows that blur or move out", () => {
    // GIVEN a drop shadow
    const shadow = "rgba(0, 0, 0, 0.2) 0px 4px 12px 0px";

    // WHEN reading its stroke
    // THEN there is none
    expect(ringStroke(shadow)).toBeNull();
  });
});

describe(shadowEffects, () => {
  it("casts a drop shadow with its offset, blur, spread and colour", () => {
    // GIVEN a card's soft shadow
    const shadow = "rgba(0, 0, 0, 0.2) 0px 4px 12px 2px";

    // WHEN reading its effects
    // THEN it is one drop shadow with CSS's lengths
    expect(shadowEffects(shadow, false)).toStrictEqual([
      {
        type: "DROP_SHADOW",
        color: { r: 0, g: 0, b: 0, a: 0.2 },
        x: 0,
        y: 4,
        blur: 12,
        spread: 2,
      },
    ]);
  });

  it("casts an inset shadow inside the box", () => {
    // GIVEN an inset shadow
    const shadow = "rgb(0, 0, 0) 0px 2px 4px 0px inset";

    // WHEN reading its effects
    // THEN it is an inner shadow
    expect(shadowEffects(shadow, false)).toMatchObject([
      { type: "INNER_SHADOW", y: 2, blur: 4 },
    ]);
  });

  it("keeps several shadows in CSS's order", () => {
    // GIVEN two shadows, the first on top
    const shadow =
      "rgba(0, 0, 0, 0.1) 0px 1px 2px 0px, rgba(0, 0, 0, 0.3) 0px 8px 24px 0px";

    // WHEN reading its effects
    // THEN they keep their order
    expect(
      shadowEffects(shadow, false).map((effect) => effect.type)
    ).toStrictEqual(["DROP_SHADOW", "DROP_SHADOW"]);
    expect(shadowEffects(shadow, false)).toMatchObject([{ y: 1 }, { y: 8 }]);
  });

  it("leaves out transparent shadows and rings that became the stroke", () => {
    // GIVEN Tailwind's empty shadows, its ring, and a drop shadow
    const shadow =
      "rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgb(59, 130, 246) 0px 0px 0px 2px, rgba(0, 0, 0, 0.2) 0px 4px 6px 0px";

    // WHEN reading its effects with the ring stroked
    // THEN only the drop shadow is left
    expect(shadowEffects(shadow, true)).toMatchObject([{ y: 4, blur: 6 }]);
  });

  it("keeps a ring as a spread shadow when the layer has a border", () => {
    // GIVEN a ring on a box whose border is its stroke
    const shadow = "rgb(59, 130, 246) 0px 0px 0px 2px";

    // WHEN reading its effects with the ring not stroked
    // THEN it is a drop shadow that only spreads
    expect(shadowEffects(shadow, false)).toMatchObject([
      { type: "DROP_SHADOW", blur: 0, spread: 2 },
    ]);
  });

  it("casts nothing for none", () => {
    // GIVEN no shadow
    // WHEN reading its effects
    // THEN there are none
    expect(shadowEffects("none", false)).toStrictEqual([]);
  });
});
