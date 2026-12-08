// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "@effect/vitest";

import { canvasFrames, canvasPlaces } from "@/src/canvas/frames";

const drawAt = (el: Element, width: number, height: number) => {
  // Happy DOM does not perform layout.
  // oxlint-disable-next-line landmines-testing/no-test-doubles
  vi.spyOn(el, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, width, height)
  );
};

describe(canvasFrames, () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("takes the frame and every drawn frame beside it", () => {
    // GIVEN a canvas with three frames, one of them hidden
    document.body.innerHTML = `<div id="canvas"><div id="a"></div><div id="b"></div><div id="c" style="display: none"></div></div>`;

    const [a, b, c] = ["a", "b", "c"].map((id) =>
      document.querySelector(`#${id}`)
    );

    for (const el of [a, b, c]) {
      if (el) {
        drawAt(el, 100, 50);
      }
    }

    // WHEN collecting the canvas's frames from the second
    const frames = b ? canvasFrames(b) : [];

    // THEN the two shown frames come, in page order
    expect(frames.map(({ id }) => id)).toStrictEqual(["a", "b"]);
  });

  it("leaves out empty boxes beside the frame", () => {
    // GIVEN a frame beside a box with no size
    document.body.innerHTML = `<div><div id="a"></div><div id="empty"></div></div>`;

    const a = document.querySelector("#a");
    const empty = document.querySelector("#empty");

    if (a && empty) {
      drawAt(a, 100, 50);
      drawAt(empty, 0, 0);
    }

    // WHEN collecting the canvas's frames
    const frames = a ? canvasFrames(a) : [];

    // THEN only the frame comes
    expect(frames.map(({ id }) => id)).toStrictEqual(["a"]);
  });

  it("takes the frame alone when it sits in the body", () => {
    // GIVEN a frame straight in the body, beside other elements
    document.body.innerHTML = `<div id="a"></div><div id="b"></div>`;
    const a = document.querySelector("#a");

    // WHEN collecting the canvas's frames
    const frames = a ? canvasFrames(a) : [];

    // THEN it comes alone
    expect(frames.map(({ id }) => id)).toStrictEqual(["a"]);
  });
});

describe(canvasPlaces, () => {
  it("keeps how frames sit, from the top-left one", () => {
    // GIVEN two frames on an unzoomed canvas
    const boxes = [
      { left: 300, top: 120, width: 400 },
      { left: 800, top: 100, width: 200 },
    ];

    // WHEN placing them
    const places = canvasPlaces(boxes, [400, 200]);

    // THEN they keep their offsets from the top-left corner
    expect(places).toStrictEqual([
      { x: 0, y: 20 },
      { x: 500, y: 0 },
    ]);
  });

  it("undoes the canvas's zoom", () => {
    // GIVEN two frames on a canvas zoomed to 50%
    const boxes = [
      { left: 0, top: 0, width: 200 },
      { left: 300, top: 50, width: 100 },
    ];

    // WHEN placing them with their unzoomed widths
    const places = canvasPlaces(boxes, [400, 200]);

    // THEN their offsets are unzoomed too
    expect(places).toStrictEqual([
      { x: 0, y: 0 },
      { x: 600, y: 100 },
    ]);
  });
});
