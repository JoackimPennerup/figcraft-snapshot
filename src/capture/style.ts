import type {
  BlendMode,
  Radius,
  Rgba,
  ScaleMode,
  SizeLimits,
  Stroke,
  TextStyle,
} from "@/src/capture/model";

const FACE_NAMES = new Map([
  [100, "Thin"],
  [200, "ExtraLight"],
  [300, "Light"],
  [400, "Regular"],
  [500, "Medium"],
  [600, "SemiBold"],
  [700, "Bold"],
  [800, "ExtraBold"],
  [900, "Black"],
]);

/**
 * The face's style name for a weight: `Regular`, `SemiBold`, `Italic`, `Bold Italic`, …
 *
 * @param weight - The CSS font weight, rounded to the nearest hundred.
 * @param italic - Whether the face is italic.
 * @returns The style name, `Regular` for a weight it doesn't know.
 */
export const faceStyle = (weight: number, italic: boolean) => {
  const base = FACE_NAMES.get(Math.round(weight / 100) * 100) ?? "Regular";

  if (!italic) {
    return base;
  }

  return base === "Regular" ? "Italic" : `${base} Italic`;
};

/**
 * A computed `font-weight` as a number.
 *
 * @param fontWeight - The computed `font-weight`.
 * @returns The weight, 400 when it isn't one.
 */
export const fontWeightOf = (fontWeight: string) => {
  if (fontWeight === "bold") {
    return 700;
  }

  if (fontWeight === "normal") {
    return 400;
  }

  const weight = Number.parseFloat(fontWeight);

  return Number.isFinite(weight) ? weight : 400;
};

type TextAlign = TextStyle["alignH"];

type TextCase = TextStyle["case"];

type TextDecoration = TextStyle["decoration"];

const cornerRadius = (value: string, box: number) => {
  const first = value.split(" ")[0] ?? "";
  const number = Number.parseFloat(first);

  if (!Number.isFinite(number) || number <= 0) {
    return 0;
  }

  return first.endsWith("%") ? (box * number) / 100 : number;
};

/** The parts of a computed style that round a box's corners. */
export type RadiusStyle = Pick<
  CSSStyleDeclaration,
  | "borderTopLeftRadius"
  | "borderTopRightRadius"
  | "borderBottomRightRadius"
  | "borderBottomLeftRadius"
>;

/**
 * A box's corner radii, from the first value of each corner; percentages resolve against `width`.
 * Radii that add up to more than a side are scaled down together, as the browser draws them: a
 * pill's `9999px` (or Tailwind's `calc(infinity * 1px)`, computed as `3.35544e+07px`) rounds to
 * half its height.
 *
 * @param style - The box's computed style.
 * @param width - The box's width.
 * @param height - The box's height.
 * @returns The four radii in pixels.
 */
export const radiusOf = (style: RadiusStyle, width: number, height: number) => {
  const tl = cornerRadius(style.borderTopLeftRadius, width);
  const tr = cornerRadius(style.borderTopRightRadius, width);
  const br = cornerRadius(style.borderBottomRightRadius, width);
  const bl = cornerRadius(style.borderBottomLeftRadius, width);

  const scale = Math.min(
    1,
    ...[
      [width, tl + tr],
      [width, bl + br],
      [height, tl + bl],
      [height, tr + br],
    ].map(([side = 0, sum = 0]) => (sum > 0 ? side / sum : 1))
  );

  return {
    tl: tl * scale,
    tr: tr * scale,
    br: br * scale,
    bl: bl * scale,
  } satisfies Radius;
};

/**
 * How an image fills its layer for an `object-fit`.
 *
 * @param objectFit - The computed `object-fit`.
 * @returns `FIT` for `contain`, `STRETCH` for `fill`, else `FILL`.
 */
export const scaleModeOf = (objectFit: string) => {
  if (objectFit === "contain") {
    return "FIT" satisfies ScaleMode;
  }

  return objectFit === "fill"
    ? ("STRETCH" satisfies ScaleMode)
    : ("FILL" satisfies ScaleMode);
};

const BLEND_MODES = new Map<string, BlendMode>([
  ["multiply", "MULTIPLY"],
  ["screen", "SCREEN"],
  ["overlay", "OVERLAY"],
  ["darken", "DARKEN"],
  ["lighten", "LIGHTEN"],
  ["color-dodge", "COLOR_DODGE"],
  ["color-burn", "COLOR_BURN"],
  ["hard-light", "HARD_LIGHT"],
  ["soft-light", "SOFT_LIGHT"],
  ["difference", "DIFFERENCE"],
  ["exclusion", "EXCLUSION"],
  ["hue", "HUE"],
  ["saturation", "SATURATION"],
  ["color", "COLOR"],
  ["luminosity", "LUMINOSITY"],
  ["plus-lighter", "LINEAR_DODGE"],
  ["plus-darker", "LINEAR_BURN"],
]);

/**
 * A layer's blend mode for a `mix-blend-mode`.
 *
 * @param mixBlendMode - The computed `mix-blend-mode`.
 * @returns The blend mode, `NORMAL` by default.
 */
export const blendOf = (mixBlendMode: string) =>
  BLEND_MODES.get(mixBlendMode.trim()) ?? ("NORMAL" satisfies BlendMode);

/**
 * A text layer's horizontal alignment for a `text-align`.
 *
 * @param textAlign - The computed `text-align`.
 * @returns The alignment, `LEFT` by default.
 */
export const textAlignOf = (textAlign: string) => {
  if (textAlign === "center") {
    return "CENTER" satisfies TextAlign;
  }

  if (textAlign === "right" || textAlign === "end") {
    return "RIGHT" satisfies TextAlign;
  }

  return textAlign === "justify"
    ? ("JUSTIFIED" satisfies TextAlign)
    : ("LEFT" satisfies TextAlign);
};

/**
 * A text layer's case for a `text-transform`.
 *
 * @param textTransform - The computed `text-transform`.
 * @returns The case, `ORIGINAL` by default.
 */
export const textCaseOf = (textTransform: string) => {
  switch (textTransform) {
    case "uppercase": {
      return "UPPER" satisfies TextCase;
    }

    case "lowercase": {
      return "LOWER" satisfies TextCase;
    }

    case "capitalize": {
      return "TITLE" satisfies TextCase;
    }

    default: {
      return "ORIGINAL" satisfies TextCase;
    }
  }
};

/**
 * A text layer's decoration for a `text-decoration-line`; a strikethrough wins over an underline.
 *
 * @param textDecorationLine - The computed `text-decoration-line`.
 * @returns The decoration, `NONE` by default.
 */
export const textDecorationOf = (textDecorationLine: string) => {
  if (textDecorationLine.includes("line-through")) {
    return "STRIKETHROUGH" satisfies TextDecoration;
  }

  return textDecorationLine.includes("underline")
    ? ("UNDERLINE" satisfies TextDecoration)
    : ("NONE" satisfies TextDecoration);
};

/**
 * `text` as `text-transform` shows it. `capitalize` starts a word at a letter with no letter, digit,
 * mark or apostrophe before it: `\b` only knows ASCII, so it would skip "élan" and split "naïve"
 * after the ï.
 *
 * @param text - The text as the page has it.
 * @param textTransform - The computed `text-transform`.
 * @returns The text as shown.
 */
export const transformText = (text: string, textTransform: string) => {
  switch (textTransform) {
    case "uppercase": {
      return text.toUpperCase();
    }

    case "lowercase": {
      return text.toLowerCase();
    }

    case "capitalize": {
      return text.replaceAll(/(?<![\p{L}\p{N}\p{M}'’])\p{Ll}/gu, (char) =>
        char.toUpperCase()
      );
    }

    default: {
      return text;
    }
  }
};

/** One side of a box's border: its width, its colour (`null` when it can't be read) and style. */
export interface BorderSide {
  readonly width: number;
  readonly color: Rgba | null;
  /** The computed `border-*-style`; solid when not given. */
  readonly style?: string;
}

/**
 * The dash pattern a `dashed` or `dotted` border of `width` draws, as Chromium sizes it: dashes 3
 * widths long with 2-width gaps on thin borders, 2 long with 1-width gaps from 3px up, and dots a
 * width long a width apart. `null` for other styles, which draw a solid line.
 *
 * @param style - The computed `border-style` of the side.
 * @param width - The border's width.
 * @returns The dash and gap lengths in pixels, or `null`.
 */
export const borderDash = (style: string, width: number) => {
  if (style === "dotted") {
    return [width, width];
  }

  if (style !== "dashed") {
    return null;
  }

  return width >= 3 ? [2 * width, width] : [3 * width, 2 * width];
};

/**
 * The stroke for the four border sides (top, right, bottom, left): the first visible side's colour,
 * and each side's own weight, 0 where it has no visible border, so a lone `border-top` stays a top
 * line instead of becoming an outline. A dashed or dotted first visible side dashes the stroke.
 * `null` when no side shows.
 *
 * @param sides - The top, right, bottom and left sides.
 * @returns The stroke, or `null`.
 */
export const strokeFrom = (sides: readonly BorderSide[]) => {
  const weights = sides.map((side) =>
    side.width > 0 && side.color !== null && side.color.a > 0 ? side.width : 0
  );

  const first = sides.find((_, i) => (weights[i] ?? 0) > 0);
  const [top = 0, right = 0, bottom = 0, left = 0] = weights;

  if (first?.color === undefined || first.color === null) {
    return null;
  }

  const weight = Math.max(top, right, bottom, left);
  const dash = borderDash(first.style ?? "solid", weight);

  return {
    color: first.color,
    weight,
    independent: [top, right, bottom, left].some((side) => side !== weight),
    weights: [top, right, bottom, left],
    ...(dash !== null && { dash }),
  } satisfies Stroke;
};

/**
 * The stroke an `outline` draws: outside the box, dashed or dotted like a border, the browser's
 * focus ring (`auto`) solid. `outline-offset` has no stroke to become, so it is left out. `null`
 * when the outline doesn't show.
 *
 * @param outline - The outline's width, colour and computed `outline-style`.
 * @returns The stroke, or `null`.
 */
export const outlineStroke = (outline: BorderSide) => {
  const style = outline.style ?? "none";

  if (
    style === "none" ||
    style === "hidden" ||
    outline.width <= 0 ||
    outline.color === null ||
    outline.color.a <= 0
  ) {
    return null;
  }

  const dash = borderDash(style, outline.width);

  return {
    color: outline.color,
    weight: outline.width,
    independent: false,
    weights: null,
    align: "OUTSIDE",
    ...(dash !== null && { dash }),
  } satisfies Stroke;
};

/**
 * Whether a computed `transform` squashes the box to nothing (`scale(0)`, a 2D determinant of
 * 0), which pages use to hide things they animate in, like a bag's badge. The determinant is of
 * the x and y columns: a b c d in 2D, m11 m12 m21 m22 in 3D.
 *
 * @param transform - The computed `transform`.
 * @returns Whether the box shows nothing.
 */
export const isCollapsed = (transform: string) => {
  const values = /^matrix(?<three>3d)?\((?<args>[^)]*)\)$/u.exec(
    transform.trim()
  );

  const args = values?.groups?.args
    ?.split(",")
    .map((value) => Number.parseFloat(value));

  if (args === undefined) {
    return false;
  }

  const [a = 1, b = 0, c = 0, d = 1] =
    values?.groups?.three === undefined
      ? args
      : [args[0], args[1], args[4], args[5]];

  return Math.abs(a * d - b * c) < 1e-9;
};

/**
 * Whether a computed `transform` (`none`, `matrix(…)` or `matrix3d(…)`) rotates or skews: the box
 * the browser reports for it is then the straight box around it, and the turn is lost. It does
 * when a term that mixes x into y or y into x is set: b and c in 2D, m12 and m21 in 3D.
 *
 * @param transform - The computed `transform`.
 * @returns Whether the box is rotated or skewed.
 */
export const isTurned = (transform: string) => {
  const values = /^matrix(?<three>3d)?\((?<args>[^)]*)\)$/u.exec(
    transform.trim()
  );

  const args = values?.groups?.args
    ?.split(",")
    .map((value) => Number.parseFloat(value));

  if (args === undefined) {
    return false;
  }

  const mixed =
    values?.groups?.three === undefined
      ? [args[1], args[2]]
      : [args[1], args[4]];

  return mixed.some((value) => Math.abs(value ?? 0) > 1e-6);
};

/** The parts of a computed style that limit a box's size. */
export type SizeLimitStyle = Pick<
  CSSStyleDeclaration,
  | "minWidth"
  | "maxWidth"
  | "minHeight"
  | "maxHeight"
  | "boxSizing"
  | "paddingTop"
  | "paddingRight"
  | "paddingBottom"
  | "paddingLeft"
  | "borderTopWidth"
  | "borderRightWidth"
  | "borderBottomWidth"
  | "borderLeftWidth"
>;

const limitPx = (value: string) =>
  /^-?[\d.]+px$/u.test(value.trim()) ? Number.parseFloat(value) : null;

/**
 * A box's `min-*` and `max-*` sizes as limits on its border box, drawn at `scale`. Only pixel
 * values count: `auto`, `none`, percentages and `calc()` depend on a parent FigCraft may size
 * differently, and 0 limits nothing. With `box-sizing: content-box` the limits are on the content
 * box, so the padding and border are added.
 *
 * @param style - The element's computed style.
 * @param scale - The element's scale.
 * @returns The limits, or `null` when none is set.
 */
export const sizeLimits = (style: SizeLimitStyle, scale = 1) => {
  const content = style.boxSizing === "content-box";

  const sum = (values: readonly string[]) =>
    content
      ? values.reduce((total, value) => total + (limitPx(value) ?? 0), 0)
      : 0;

  const extraW = sum([
    style.paddingLeft,
    style.paddingRight,
    style.borderLeftWidth,
    style.borderRightWidth,
  ]);

  const extraH = sum([
    style.paddingTop,
    style.paddingBottom,
    style.borderTopWidth,
    style.borderBottomWidth,
  ]);

  const limit = (value: string, extra: number) => {
    const size = limitPx(value);

    return size === null || size <= 0 ? null : (size + extra) * scale;
  };

  const limits: SizeLimits = {
    minW: limit(style.minWidth, extraW),
    maxW: limit(style.maxWidth, extraW),
    minH: limit(style.minHeight, extraH),
    maxH: limit(style.maxHeight, extraH),
  };

  return Object.values(limits).every((value) => value === null) ? null : limits;
};
