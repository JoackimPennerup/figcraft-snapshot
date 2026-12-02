import { describe, expect, it } from "@effect/vitest";

import { clipPathOutline, UNREADABLE } from "@/src/capture/clip-path";
import { boundsOf } from "@/src/capture/svg-geometry";

const boundsFor = (clipPath: string, w = 200, h = 100, scale = 1) => {
  const outline = clipPathOutline(clipPath, w, h, scale);

  return outline === null || outline === UNREADABLE
    ? outline
    : boundsOf(outline.subs);
};

describe(clipPathOutline, () => {
  it("clips to a circle of a percentage of the box", () => {
    // GIVEN a 50% circle on a 100×100 avatar
    // WHEN reading its outline
    // THEN it is the inscribed circle (50% of the box's diagonal over √2)
    expect(boundsFor("circle(50% at 50% 50%)", 100, 100)).toStrictEqual({
      x: 0,
      y: 0,
      w: 100,
      h: 100,
    });
  });

  it("sizes a circle without a radius to its closest side", () => {
    // GIVEN a circle centred on a 200×100 box
    // WHEN reading its outline
    // THEN its radius is half the height
    expect(boundsFor("circle(at 50% 50%)")).toStrictEqual({
      x: 50,
      y: 0,
      w: 100,
      h: 100,
    });
  });

  it("clips to an ellipse filling the box", () => {
    // GIVEN an ellipse 50% by 50%
    // WHEN reading its outline
    // THEN it touches every side
    expect(boundsFor("ellipse(50% 50% at 50% 50%)")).toStrictEqual({
      x: 0,
      y: 0,
      w: 200,
      h: 100,
    });
  });

  it("insets a rectangle by its sides", () => {
    // GIVEN an inset of 10px top and bottom, 20px left and right
    // WHEN reading its outline
    // THEN it is the box less those
    expect(boundsFor("inset(10px 20px round 4px)")).toStrictEqual({
      x: 20,
      y: 10,
      w: 160,
      h: 80,
    });
  });

  it("clips to a polygon's points", () => {
    // GIVEN a triangle pointing up
    const outline = clipPathOutline(
      "polygon(50% 0%, 100% 100%, 0% 100%)",
      200,
      100
    );

    // WHEN reading its outline
    // THEN it starts at the top middle and has three sides
    expect(outline).toMatchObject({
      nonZero: true,
      subs: [{ start: [100, 0], closed: true }],
    });
  });

  it("reads a path in pixels drawn at the element's scale", () => {
    // GIVEN a path clip on an element drawn at twice its size
    // WHEN reading its outline
    // THEN its points are twice as far out
    expect(
      boundsFor('path("M 0 0 L 50 0 L 50 25 Z")', 200, 100, 2)
    ).toStrictEqual({ x: 0, y: 0, w: 100, h: 50 });
  });

  it("has no outline for none or an inset that clips nothing", () => {
    // GIVEN no clip path, and inset(0)
    // WHEN reading their outlines
    // THEN there are none
    expect([
      clipPathOutline("none", 10, 10),
      clipPathOutline("inset(0px)", 10, 10),
    ]).toStrictEqual([null, null]);
  });

  it("can't read references and other boxes", () => {
    // GIVEN an SVG clip path reference and a circle on the content box
    // WHEN reading their outlines
    // THEN neither can be read
    expect([
      clipPathOutline('url("#clip")', 10, 10),
      clipPathOutline("circle(50% at 50% 50%) content-box", 10, 10),
    ]).toStrictEqual([UNREADABLE, UNREADABLE]);
  });
});
