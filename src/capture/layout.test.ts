import { describe, expect, it } from "@effect/vitest";

import { gridSpan, layoutOf, markFlow } from "@/src/capture/layout";
import type { LayoutStyle } from "@/src/capture/layout";
import { snapNode } from "@/src/capture/model";
import type { FlexLayout } from "@/src/capture/model";

const style = (fields: Partial<LayoutStyle>) => ({
  display: "block",
  paddingTop: "1px",
  paddingRight: "2px",
  paddingBottom: "3px",
  paddingLeft: "4px",
  borderTopWidth: "0px",
  borderRightWidth: "0px",
  borderBottomWidth: "0px",
  borderLeftWidth: "0px",
  columnGap: "8px",
  rowGap: "6px",
  gridTemplateColumns: "none",
  gridTemplateRows: "none",
  flexDirection: "row",
  justifyContent: "normal",
  alignItems: "normal",
  flexWrap: "nowrap",
  ...fields,
});

const WRAPPING_ROW = {
  mode: "HORIZONTAL",
  gap: 8,
  crossGap: 8,
  padding: [0, 0, 0, 0],
  mainAlign: "MIN",
  crossAlign: "MIN",
  stretchChildren: false,
  wrap: true,
  hug: false,
} satisfies FlexLayout;

describe(layoutOf, () => {
  it("reads a subgrid axis as the parent's tracks, resolved once its place is known", () => {
    // GIVEN a grid whose rows are a subgrid over three parent tracks
    const css = style({
      display: "grid",
      gridTemplateColumns: "200px",
      gridTemplateRows: "subgrid",
    });

    // WHEN reading its layout
    const layout = layoutOf(css);

    // THEN the columns are read and the rows wait for the parent's, marked as a subgrid
    expect(layout).toStrictEqual({
      mode: "GRID",
      gap: 8,
      crossGap: 6,
      padding: [1, 2, 3, 4],
      cols: [200],
      rows: [],
      subgridRows: true,
    });
  });

  it("maps a flex row to horizontal auto layout", () => {
    // GIVEN a centred, spaced-between flex row
    const css = style({
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
    });

    // WHEN reading its layout
    const layout = layoutOf(css);

    // THEN it is horizontal, with the column gap along the row
    expect(layout).toStrictEqual({
      mode: "HORIZONTAL",
      gap: 8,
      crossGap: 6,
      padding: [1, 2, 3, 4],
      mainAlign: "SPACE_BETWEEN",
      crossAlign: "CENTER",
      stretchChildren: false,
      wrap: false,
      hug: false,
    });
  });

  it("swaps the gaps for a column and hugs inline-flex", () => {
    // GIVEN an inline-flex column
    const css = style({ display: "inline-flex", flexDirection: "column" });

    // WHEN reading its layout
    const layout = layoutOf(css);

    // THEN the row gap runs along it and the frame sizes to its content
    expect(layout).toMatchObject({
      mode: "VERTICAL",
      gap: 6,
      crossGap: 8,
      hug: true,
    });
  });

  it("reads a grid's resolved track sizes", () => {
    // GIVEN a grid as the browser computes it
    const css = style({
      display: "grid",
      gridTemplateColumns: "100px 50.5px",
      gridTemplateRows: "40px",
    });

    // WHEN reading its layout
    const layout = layoutOf(css);

    // THEN its tracks are pixel sizes
    expect(layout).toMatchObject({
      mode: "GRID",
      cols: [100, 50.5],
      rows: [40],
    });
  });

  it("leaves a grid's line names out of its tracks", () => {
    // GIVEN a grid whose computed tracks carry named lines, one of them with two names
    const css = style({
      display: "grid",
      gridTemplateColumns:
        "[full-start] 16px [content-start] 960px [content-end] 16px [full-end]",
      gridTemplateRows: "[top a] 40px [bottom]",
    });

    // WHEN reading its layout
    const layout = layoutOf(css);

    // THEN only the sizes become tracks
    expect(layout).toMatchObject({ cols: [16, 960, 16], rows: [40] });
  });

  it("has no layout for block elements", () => {
    // GIVEN a block
    const css = style({});

    // WHEN reading its layout
    const layout = layoutOf(css);

    // THEN there is none
    expect(layout).toBeNull();
  });
});

describe(gridSpan, () => {
  it("finds the first track a box overlaps and how many it covers", () => {
    // GIVEN three 100px tracks with 10px gaps, and a box over the second and third
    const sizes = [100, 100, 100];

    // WHEN locating the box
    const span = gridSpan(sizes, 10, 0, 110, 320);

    // THEN it starts at track 1 and spans two
    expect(span).toStrictEqual({ index: 1, span: 2 });
  });

  it("anchors to the track the box covers most of, past a line's bleed", () => {
    // GIVEN two rows of 60px and 40px, and a text box that starts 1px into the first row's end
    // but sits almost entirely in the second
    const sizes = [60, 40];

    // WHEN locating the box
    const span = gridSpan(sizes, 0, 0, 59, 80);

    // THEN it anchors to the second row, which holds most of it
    expect(span).toStrictEqual({ index: 1, span: 2 });
  });
});

describe(markFlow, () => {
  it("leaves positioned children out of the flow and anchors grid children", () => {
    // GIVEN a grid with a child in its second column and an absolute badge
    const root = snapNode({
      layout: {
        mode: "GRID",
        gap: 10,
        crossGap: 0,
        padding: [0, 0, 0, 0],
        cols: [100, 100],
        rows: [50],
      },
      children: [
        snapNode({ name: "cell", x: 110, w: 100, h: 50 }),
        snapNode({ name: "badge", positioned: true }),
      ],
    });

    // WHEN marking the flow
    markFlow(root, null);

    // THEN the cell flows in column 1 and the badge doesn't flow
    const [cell, badge] = root.children;
    expect([cell?.flow, cell?.gridAnchor?.col, badge?.flow]).toStrictEqual([
      true,
      { index: 1, span: 1 },
      false,
    ]);
  });

  it("holds a grid child placed inside its cell in a frame the size of the cell", () => {
    // GIVEN a one-row grid whose second cell's padded text became the layer, 12px in and 10px down
    const text = snapNode({
      kind: "TEXT",
      name: "label",
      x: 698,
      y: 10,
      w: 120,
      h: 20,
    });

    const root = snapNode({
      layout: {
        mode: "GRID",
        gap: 0,
        crossGap: 0,
        padding: [0, 0, 0, 0],
        cols: [686, 144],
        rows: [40],
      },
      children: [text],
    });

    // WHEN marking the flow
    markFlow(root, null);

    // THEN a holder fills the cell in its place, with the text where the page drew it
    const [holder] = root.children;
    expect(holder).toMatchObject({
      kind: "FRAME",
      x: 686,
      y: 0,
      w: 144,
      h: 40,
      flow: true,
      gridAnchor: { col: { index: 1, span: 1 }, row: { index: 0, span: 1 } },
    });
    expect(holder?.children).toStrictEqual([
      { ...text, x: 12, y: 10, flow: false, gridAnchor: null },
    ]);
  });

  it("starts a growing child of a wrapping row on the line the page put it on", () => {
    // GIVEN a wrapping row whose header fills the first line and whose growing content wraps below
    const content = snapNode({ name: "content", y: 69, w: 1280, grow: true });

    const root = snapNode({
      layout: { ...WRAPPING_ROW, gap: 0, crossGap: 0 },
      children: [snapNode({ name: "header", w: 1280, h: 69 }), content],
    });

    // WHEN marking the flow
    markFlow(root, null);

    // THEN the content can't shrink below the line, a hair under its width
    expect(content.limits).toStrictEqual({
      minW: 1279.99,
      maxW: null,
      minH: null,
      maxH: null,
    });
  });

  it("narrows the children of a wrapping row by a hair so a full line stays one line", () => {
    // GIVEN a wrapping row of a 100px button and a text
    const button = snapNode({ name: "button", w: 100, h: 28 });
    const text = snapNode({ kind: "TEXT", name: "label", x: 108, w: 40 });

    const root = snapNode({
      layout: WRAPPING_ROW,
      children: [button, text],
    });

    // WHEN marking the flow
    markFlow(root, null);

    // THEN the button is a hundredth of a pixel narrower and the text, measured by FigCraft, is not
    expect(button).toMatchObject({ w: 99.99, h: 28 });
    expect(text.w).toBe(40);
  });

  it("leaves the children of a row that doesn't wrap their sizes", () => {
    // GIVEN a row that doesn't wrap, with a growing child
    const child = snapNode({ name: "child", w: 100, grow: true });

    const root = snapNode({
      layout: { ...WRAPPING_ROW, wrap: false },
      children: [child],
    });

    // WHEN marking the flow
    markFlow(root, null);

    // THEN the child keeps its width and has no limits
    expect(child).toMatchObject({ w: 100, limits: null });
  });

  it("resolves a subgrid's rows to the parent tracks it spans", () => {
    // GIVEN a 2-track row grid whose card spans both tracks and lays its rows out as a subgrid
    const root = snapNode({
      layout: {
        mode: "GRID",
        gap: 0,
        crossGap: 0,
        padding: [0, 0, 0, 0],
        cols: [300, 300],
        rows: [62, 46],
      },
      children: [
        snapNode({
          name: "card",
          x: 0,
          w: 300,
          h: 108,
          layout: {
            mode: "GRID",
            gap: 0,
            crossGap: 0,
            padding: [24, 24, 24, 24],
            cols: [252],
            rows: [],
            subgridRows: true,
          },
          children: [
            snapNode({ name: "stat", x: 24, y: 26, w: 86, h: 38 }),
            snapNode({ name: "caption", x: 24, y: 62, w: 252, h: 21 }),
          ],
        }),
      ],
    });

    // WHEN marking the flow
    markFlow(root, null);

    // THEN the card's rows are the two tracks it spans, with its own padding taken off the ends,
    // and its texts anchor to one each
    const [card] = root.children;
    expect(card?.layout).toStrictEqual({
      mode: "GRID",
      gap: 0,
      crossGap: 0,
      padding: [24, 24, 24, 24],
      cols: [252],
      rows: [38, 22],
      subgridRows: true,
    });
    expect(
      card?.children.map((child) => child.gridAnchor?.row.index)
    ).toStrictEqual([0, 1]);
  });
});

describe("layoutOf borders", () => {
  it("counts the border in the padding, since FigCraft pads from the frame's edge", () => {
    // GIVEN a flex box with 1px borders and 8px padding
    const css = style({
      display: "flex",
      paddingTop: "8px",
      paddingRight: "8px",
      paddingBottom: "8px",
      paddingLeft: "8px",
      borderTopWidth: "1px",
      borderRightWidth: "1px",
      borderBottomWidth: "1px",
      borderLeftWidth: "1px",
    });

    // WHEN reading its layout
    const layout = layoutOf(css);

    // THEN each side's padding includes its border
    expect(layout?.padding).toStrictEqual([9, 9, 9, 9]);
  });
});
