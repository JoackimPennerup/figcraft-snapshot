import { describe, expect, it } from "@effect/vitest";

import { ringStroke } from "@/src/capture/shadow";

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
