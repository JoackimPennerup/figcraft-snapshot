import { execFileSync } from "node:child_process";

import { describe, expect, it } from "@effect/vitest";

import { markFlow } from "@/src/capture/layout";
import { snapNode } from "@/src/capture/model";
import type {
  CharacterStyle,
  Paint,
  SnapNode,
  TextStyle,
} from "@/src/capture/model";
import type { ArchiveImage } from "@/src/fig/archive";
import { buildFigFromPage } from "@/src/fig/build";
import { sha1 } from "@/src/fig/sha1";

// The harness that imports a .fig with FigCraft's own code (tools/fig-import), when built.
const FIG_IMPORT = process.env.FIG_IMPORT ?? "";

interface ImportedLayer {
  readonly name: string;
}

interface Imported {
  readonly warnings: readonly string[];
  readonly layers: readonly ImportedLayer[];
}

const isImported = (value: unknown): value is Imported =>
  typeof value === "object" &&
  value !== null &&
  "warnings" in value &&
  Array.isArray(value.warnings) &&
  "layers" in value &&
  Array.isArray(value.layers);

// Builds `root` into a .fig, imports it with FigCraft, and finds its layers by name.
const imported = async (
  root: SnapNode,
  images: readonly ArchiveImage[] = []
) => {
  markFlow(root, null);

  const { bytes } = await buildFigFromPage(
    { root, images, content: { w: 0, h: 0 }, warnings: [] },
    "Fixture"
  );

  const output = execFileSync(FIG_IMPORT, {
    input: bytes,
    maxBuffer: 64 * 1024 * 1024,
  });

  const parsed: unknown = JSON.parse(output.toString());

  if (!isImported(parsed)) {
    throw new Error("the harness printed something else");
  }

  const { warnings, layers } = parsed;

  return {
    warnings,
    layer: (name: string) => layers.find((layer) => layer.name === name),
    layersNamed: (name: string) =>
      layers.filter((layer) => layer.name === name),
  };
};

const BLACK = { r: 0, g: 0, b: 0, a: 1 };
const WHITE = { r: 1, g: 1, b: 1, a: 1 };

const CHARACTER: CharacterStyle = {
  family: "Inter",
  style: "Regular",
  size: 14,
  letterSpacing: { value: 0, units: "PIXELS" },
  case: "ORIGINAL",
  decoration: "NONE",
  color: BLACK,
};

const text = (chars: string, fields: Partial<TextStyle> = {}) =>
  ({
    ...CHARACTER,
    chars,
    paragraphs: 1,
    autoResize: "WIDTH_AND_HEIGHT",
    maxLines: 0,
    lineHeight: { value: 100, units: "PERCENT" },
    alignH: "LEFT",
    characterStyleIds: [],
    characterStyles: [],
    ...fields,
  }) satisfies TextStyle;

const PNG = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
  ),
  (char) => char.codePointAt(0) ?? 0
);

const PNG_HEX = [...(await sha1(PNG))]
  .map((byte) => byte.toString(16).padStart(2, "0"))
  .join("");

const gradient = (
  type: "GRADIENT_LINEAR" | "GRADIENT_RADIAL" | "GRADIENT_ANGULAR"
) =>
  ({
    type,
    stops: [
      { color: BLACK, position: 0 },
      { color: WHITE, position: 1 },
    ],
    transform: [1, 0, 0, 1, 0, 0],
    opacity: 1,
  }) satisfies Paint;

const box = (name: string, fill: Paint) =>
  snapNode({ kind: "ROUNDED_RECTANGLE", name, w: 10, h: 10, fills: [fill] });

const FLEX = {
  mode: "VERTICAL",
  gap: 8,
  crossGap: 0,
  padding: [1, 2, 3, 4],
  mainAlign: "SPACE_BETWEEN",
  crossAlign: "CENTER",
  stretchChildren: false,
  wrap: false,
  hug: false,
} as const;

describe.skipIf(FIG_IMPORT === "")("FigCraft's import", () => {
  it("lays a flex frame out as auto layout, absolute children apart", async () => {
    // GIVEN a vertical flex frame with a growing child and an absolute badge
    const root = snapNode({
      name: "card",
      w: 400,
      h: 300,
      layout: FLEX,
      children: [
        snapNode({ name: "body", w: 100, h: 50, grow: true }),
        snapNode({ name: "badge", x: 380, w: 10, h: 10, positioned: true }),
      ],
    });

    // WHEN FigCraft imports it
    const { warnings, layer } = await imported(root);

    // THEN the frame keeps its layout and the badge stays absolute
    expect(warnings).toStrictEqual([]);
    expect(layer("card")).toMatchObject({
      layout: {
        mode: "vertical",
        gap: 8,
        padding: [1, 2, 3, 4],
        main_align: "spaceBetween",
        cross_align: "center",
      },
    });
    expect(layer("body")).toMatchObject({ child_layout: { absolute: false } });
    expect(layer("badge")).toMatchObject({ child_layout: { absolute: true } });
  });

  it("puts grid children in their cells", async () => {
    // GIVEN a two-by-one grid, the second child spanning nothing extra
    const root = snapNode({
      name: "grid",
      w: 210,
      h: 50,
      layout: {
        mode: "GRID",
        gap: 10,
        crossGap: 0,
        padding: [0, 0, 0, 0],
        cols: [100, 100],
        rows: [50],
      },
      children: [
        snapNode({ name: "a", w: 100, h: 50 }),
        snapNode({ name: "b", x: 110, w: 100, h: 50 }),
      ],
    });

    // WHEN FigCraft imports it
    const { layer } = await imported(root);

    // THEN each child sits in its column
    expect(layer("grid")).toMatchObject({ layout: { mode: "grid" } });
    expect(layer("a")).toMatchObject({ child_layout: { grid_column: 0 } });
    expect(layer("b")).toMatchObject({ child_layout: { grid_column: 1 } });
  });

  it("keeps a grid child where the page put it inside its cell", async () => {
    // GIVEN a one-row grid whose first cell's text sits 12px in and 10px down, as a padded cell
    const root = snapNode({
      name: "row",
      w: 830,
      h: 40,
      layout: {
        mode: "GRID",
        gap: 0,
        crossGap: 0,
        padding: [0, 0, 0, 0],
        cols: [686, 144],
        rows: [40],
      },
      children: [
        snapNode({ name: "label", x: 12, y: 10, w: 120, h: 20 }),
        snapNode({ name: "value", x: 686, w: 144, h: 40 }),
      ],
    });

    // WHEN FigCraft imports it
    const { layersNamed } = await imported(root);

    // THEN a holder fills the first cell and the label stays 12px in and 10px down inside it
    expect(layersNamed("label")).toMatchObject([
      { width: 686, height: 40, child_layout: { grid_column: 0 } },
      { width: 120, height: 20, transform: [1, 0, 0, 1, 12, 10] },
    ]);
  });

  it("keeps text, its font, its runs and its links", async () => {
    // GIVEN a link whose last word is bold and links elsewhere
    const root = snapNode({
      name: "page",
      w: 200,
      h: 50,
      children: [
        snapNode({
          kind: "TEXT",
          name: "link",
          w: 100,
          h: 20,
          text: text("Read docs", {
            link: "https://example.com/",
            characterStyleIds: [0, 0, 0, 0, 0, 1, 1, 1, 1],
            characterStyles: [
              {
                ...CHARACTER,
                style: "Bold",
                link: "https://example.com/docs",
              },
            ],
          }),
        }),
      ],
    });

    // WHEN FigCraft imports it
    const { layer } = await imported(root);

    // THEN the characters, font, links and the bold run come through
    expect(layer("link")).toMatchObject({
      type: "text",
      characters: "Read docs",
      style: {
        font_family: "Inter",
        font_style: "Regular",
        font_size: 14,
        link: "https://example.com/",
      },
      runs: [
        {
          start: 5,
          end: 9,
          style: { font_style: "Bold", link: "https://example.com/docs" },
        },
      ],
    });
  });

  it("paints gradients and images", async () => {
    // GIVEN boxes filled with each kind of gradient and an image
    const root = snapNode({
      name: "page",
      w: 100,
      h: 100,
      children: [
        box("linear", gradient("GRADIENT_LINEAR")),
        box("radial", gradient("GRADIENT_RADIAL")),
        box("conic", gradient("GRADIENT_ANGULAR")),
        box("photo", {
          type: "IMAGE",
          hashHex: PNG_HEX,
          scaleMode: "FILL",
          opacity: 1,
        }),
      ],
    });

    // WHEN FigCraft imports it
    const { warnings, layer } = await imported(root, [
      { hex: PNG_HEX, bytes: PNG },
    ]);

    // THEN each keeps its kind of paint, and the image is found
    expect(warnings).toStrictEqual([]);
    expect(
      ["linear", "radial", "conic"].map((name) => layer(name))
    ).toMatchObject([
      { fills: [{ type: "gradient", kind: "linear" }] },
      { fills: [{ type: "gradient", kind: "radial" }] },
      { fills: [{ type: "gradient", kind: "angular" }] },
    ]);
    expect(layer("photo")).toMatchObject({
      fills: [{ type: "image", scale_mode: "fill" }],
    });
  });

  it("strokes borders per side, dashed", async () => {
    // GIVEN a dashed bottom border
    const root = snapNode({
      name: "page",
      w: 100,
      h: 100,
      children: [
        snapNode({
          name: "row",
          w: 100,
          h: 20,
          stroke: {
            color: BLACK,
            weight: 2,
            independent: true,
            weights: [0, 0, 2, 0],
            dash: [6, 4],
          },
        }),
      ],
    });

    // WHEN FigCraft imports it
    const { layer } = await imported(root);

    // THEN only the bottom side strokes, dashed
    expect(layer("row")).toMatchObject({
      stroke: { weight: 2, sides: [0, 0, 2, 0], dashes: [6, 4] },
      strokes: [{ type: "solid" }],
    });
  });

  it("keeps shadows and blurs", async () => {
    // GIVEN a card with a drop shadow, an inner shadow and a backdrop blur
    const root = snapNode({
      name: "card",
      w: 100,
      h: 50,
      effects: [
        { type: "DROP_SHADOW", color: BLACK, x: 0, y: 4, blur: 12, spread: 2 },
        { type: "INNER_SHADOW", color: BLACK, x: 1, y: 1, blur: 0, spread: 0 },
        { type: "BACKGROUND_BLUR", radius: 24 },
      ],
    });

    // WHEN FigCraft imports it
    const { layer } = await imported(root);

    // THEN they come through in order with their lengths
    expect(layer("card")).toMatchObject({
      effects: [
        { type: "dropShadow", offset: [0, 4], radius: 12, spread: 2 },
        { type: "innerShadow", offset: [1, 1] },
        { type: "backgroundBlur", radius: 24 },
      ],
    });
  });

  it("reads vector networks as vectors", async () => {
    // GIVEN a triangle
    const corner = { a: 0, ta: [0, 0], b: 1, tb: [0, 0] } as const;

    const root = snapNode({
      name: "page",
      w: 20,
      h: 20,
      children: [
        snapNode({
          kind: "VECTOR",
          name: "triangle",
          w: 10,
          h: 10,
          fills: [{ type: "SOLID", color: BLACK, opacity: 1 }],
          network: {
            vertices: [
              { x: 0, y: 10 },
              { x: 5, y: 0 },
              { x: 10, y: 10 },
            ],
            segments: [
              corner,
              { ...corner, a: 1, b: 2 },
              { ...corner, a: 2, b: 0 },
            ],
            regions: [{ nonZero: true, loops: [[0, 1, 2]] }],
            size: { w: 10, h: 10 },
          },
        }),
      ],
    });

    // WHEN FigCraft imports it
    const { warnings, layer } = await imported(root);

    // THEN it is a vector
    expect(warnings).toStrictEqual([]);
    expect(layer("triangle")).toMatchObject({ type: "vector" });
  });

  it("limits sizes and clips content", async () => {
    // GIVEN a clipping frame capped at 640px wide and at least 200px tall
    const root = snapNode({
      name: "container",
      w: 640,
      h: 300,
      clip: true,
      limits: { minW: null, maxW: 640, minH: 200, maxH: null },
    });

    // WHEN FigCraft imports it
    const { layer } = await imported(root);

    // THEN it keeps its size, its limits and its clip
    expect(layer("container")).toMatchObject({
      width: 640,
      height: 300,
      clip: true,
      child_layout: { max_w: 640, min_h: 200 },
    });
  });

  it("turns rotated layers", async () => {
    // GIVEN a bar turned a quarter about its centre
    const root = snapNode({
      name: "page",
      w: 200,
      h: 200,
      children: [
        snapNode({
          kind: "ROUNDED_RECTANGLE",
          name: "bar",
          x: 10,
          y: 40,
          w: 100,
          h: 20,
          rotation: 90,
          positioned: true,
          fills: [{ type: "SOLID", color: BLACK, opacity: 1 }],
        }),
      ],
    });

    // WHEN FigCraft imports it
    const { layer } = await imported(root);

    // THEN it keeps its size and turns from its corner at (70, 0)
    expect(layer("bar")).toMatchObject({
      width: 100,
      height: 20,
      transform: [0, 1, -1, 0, 70, 0],
    });
  });

  it("masks the layers above a mask", async () => {
    // GIVEN a square masked by a circle
    const root = snapNode({
      name: "avatar",
      w: 100,
      h: 100,
      children: [
        snapNode({
          kind: "ROUNDED_RECTANGLE",
          name: "circle",
          w: 100,
          h: 100,
          radius: { tl: 50, tr: 50, br: 50, bl: 50 },
          mask: true,
          fills: [{ type: "SOLID", color: BLACK, opacity: 1 }],
        }),
        box("photo", { type: "SOLID", color: WHITE, opacity: 1 }),
      ],
    });

    // WHEN FigCraft imports it
    const { layer } = await imported(root);

    // THEN the circle is a mask by its alpha and the photo isn't
    expect(layer("circle")).toMatchObject({ is_mask: true });
    expect(layer("photo")).not.toHaveProperty("is_mask");
  });
});
