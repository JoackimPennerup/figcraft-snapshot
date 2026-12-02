import { describe, expect, it } from "@effect/vitest";

import { maskedBy } from "@/src/capture/mask";
import { snapNode } from "@/src/capture/model";

describe(maskedBy, () => {
  it("puts the mask under the layer in a frame taking the element's place", () => {
    // GIVEN a half-opaque absolute card at (10, 20) and a circle to mask it with
    const card = snapNode({
      name: "card",
      x: 10,
      y: 20,
      w: 100,
      h: 100,
      opacity: 0.5,
      positioned: true,
    });

    const circle = snapNode({
      kind: "VECTOR",
      name: "clip-path",
      w: 100,
      h: 100,
    });

    // WHEN masking the card
    const frame = maskedBy(card, circle, { x: 10, y: 20, w: 100, h: 100 });

    // THEN the frame takes the card's place, opacity and positioning
    expect(frame).toMatchObject({
      name: "card",
      x: 10,
      y: 20,
      opacity: 0.5,
      positioned: true,
    });
    expect(
      frame.children.map((child) => [child.name, child.mask])
    ).toStrictEqual([
      ["clip-path", true],
      ["card", false],
    ]);
    expect(card).toMatchObject({ x: 0, y: 0, opacity: 1, positioned: false });
  });
});
