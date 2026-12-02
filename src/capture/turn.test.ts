// @vitest-environment happy-dom
import { describe, expect, it } from "@effect/vitest";

import { snapNode } from "@/src/capture/model";
import { turnLayer, turnOf, turnsUnshown, unturn } from "@/src/capture/turn";

const QUARTER = "matrix(0, 1, -1, 0, 0, 0)";

const rect = (left: number, top: number, width: number, height: number) =>
  new DOMRect(left, top, width, height);

const rounded = (value: number) => Math.round(value * 1e6) / 1e6 + 0;

describe(turnOf, () => {
  it("reads a rotating transform's angle", () => {
    // GIVEN a quarter turn
    // WHEN reading its turn
    // THEN it is 90° at its own size
    expect(turnOf({ transform: QUARTER, rotate: "none" })).toStrictEqual({
      degrees: 90,
      scale: 1,
    });
  });

  it("keeps the even scale a rotating transform draws at", () => {
    // GIVEN rotate(30deg) scale(2)
    const cos = 2 * Math.cos(Math.PI / 6);
    const sin = 2 * Math.sin(Math.PI / 6);
    const transform = `matrix(${cos}, ${sin}, ${-sin}, ${cos}, 0, 0)`;

    // WHEN reading its turn
    const turn = turnOf({ transform, rotate: "none" });

    // THEN it turns 30° at twice its size
    expect([
      rounded(turn?.degrees ?? 0),
      rounded(turn?.scale ?? 0),
    ]).toStrictEqual([30, 2]);
  });

  it("adds the rotate property to the transform's turn", () => {
    // GIVEN Tailwind's rotate-45 on a box moved by its transform
    const style = { transform: "matrix(1, 0, 0, 1, 10, 0)", rotate: "45deg" };

    // WHEN reading its turn
    // THEN it is 45°
    expect(turnOf(style)).toStrictEqual({ degrees: 45, scale: 1 });
  });

  it("has no turn for moves, scales, skews and flips", () => {
    // GIVEN no transform, a move, a scale, a skew and a flip
    const transforms = [
      "none",
      "matrix(1, 0, 0, 1, 20, 10)",
      "matrix(2, 0, 0, 2, 0, 0)",
      "matrix(1, 0, 0.36397, 1, 0, 0)",
      "matrix(-1, 0, 0, 1, 0, 0)",
    ];

    // WHEN reading their turns
    const turns = transforms.map((transform) =>
      turnOf({ transform, rotate: "none" })
    );

    // THEN there are none
    expect(turns).toStrictEqual([null, null, null, null, null]);
  });
});

describe(turnsUnshown, () => {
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
    const turned = transforms.map((transform) =>
      turnsUnshown({ transform, rotate: "none" })
    );

    // THEN only the turn, the skew and the 3D turn count
    expect(turned).toStrictEqual([false, false, false, true, true, true]);
  });

  it("counts the rotate property", () => {
    // GIVEN a box turned by `rotate`
    // WHEN checking it
    // THEN it turns
    expect(turnsUnshown({ transform: "none", rotate: "10deg" })).toBeTruthy();
  });
});

describe(turnLayer, () => {
  it("turns an element's layer about its centre to where it is drawn", () => {
    // GIVEN a 100×20 bar measured at (0, 0), drawn turned a quarter around (60, 60)
    const layer = snapNode({ w: 100, h: 20 });

    const boxes = {
      box: rect(0, 0, 100, 20),
      drawn: rect(50, 10, 20, 100),
      parent: rect(0, 0, 200, 200),
    };

    // WHEN turning its layer
    turnLayer(layer, 90, boxes);

    // THEN its centre is the drawn box's, turned 90°, and it no longer flows
    expect([layer.x + 50, layer.y + 10, layer.rotation]).toStrictEqual([
      60, 60, 90,
    ]);
    expect(layer.positioned).toBeTruthy();
  });

  it("turns a layer off the element's centre about the element's centre", () => {
    // GIVEN text 10px right of its 100×20 element's centre, the element turned a quarter in place
    const text = snapNode({ x: 50, y: 5, w: 20, h: 10 });

    const boxes = {
      box: rect(0, 0, 100, 20),
      drawn: rect(40, -40, 20, 100),
      parent: rect(0, 0, 200, 200),
    };

    // WHEN turning the text's layer
    turnLayer(text, 90, boxes);

    // THEN its centre is 10px below the element's
    expect([rounded(text.x + 10), rounded(text.y + 5)]).toStrictEqual([50, 20]);
  });
});

describe(unturn, () => {
  it("takes the turn off and puts the style attribute back", () => {
    // GIVEN a box turned by its inline style
    document.body.innerHTML =
      '<div style="transform: rotate(45deg); color: red"></div>';
    const box = document.body.querySelector("div");

    if (box === null) {
      throw new Error("no box");
    }

    // WHEN taking its turn off, then putting it back
    const restore = unturn(box, { degrees: 45, scale: 1 });
    const during = box.style.getPropertyValue("transform");
    restore();

    // THEN it was unturned, and its style is as it was
    expect(during).toBe("none");
    expect(box.getAttribute("style")).toBe(
      "transform: rotate(45deg); color: red"
    );
  });

  it("removes the style attribute it added", () => {
    // GIVEN a box turned by a class
    document.body.innerHTML = "<div></div>";
    const box = document.body.querySelector("div");

    if (box === null) {
      throw new Error("no box");
    }

    // WHEN taking its turn off, then putting it back
    unturn(box, { degrees: 45, scale: 2 })();

    // THEN it has no style attribute
    expect(box.hasAttribute("style")).toBeFalsy();
  });
});
