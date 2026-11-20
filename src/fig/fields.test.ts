import { describe, expect, it } from "@effect/vitest";

import { position } from "@/src/fig/fields";

describe(position, () => {
  it("writes four base-94 digits starting at '!'", () => {
    // GIVEN the first, second and 95th child
    const indices = [0, 1, 94];

    // WHEN naming their positions
    const positions = indices.map(position);

    // THEN each is four characters, carrying into the next digit at 94
    expect(positions).toStrictEqual(["!!!!", '!!!"', '!!"!']);
  });

  it("sorts in child order", () => {
    // GIVEN the positions of 300 children
    const positions = Array.from({ length: 300 }, (_, i) => position(i));

    // WHEN sorting them as strings
    const sorted = positions.toSorted();

    // THEN the order doesn't change
    expect(sorted).toStrictEqual(positions);
  });
});
