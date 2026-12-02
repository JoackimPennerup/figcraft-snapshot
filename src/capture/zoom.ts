import { styleOf } from "@/src/capture/dom";
import type {
  CharacterStyle,
  Layout,
  LengthValue,
  Padding,
  Radius,
  SnapNode,
  Stroke,
  TextStyle,
} from "@/src/capture/model";

const MATRIX = /^matrix(?<three>3d)?\((?<args>[^)]*)\)$/u;

/**
 * How much a computed `transform` scales areas, as one factor: the square root of its 2D
 * determinant (a b c d in 2D, m11 m12 m21 m22 in 3D), 1 for `none`.
 *
 * @param transform - The computed `transform`.
 * @returns The scale, positive.
 */
export const transformScale = (transform: string) => {
  const values = MATRIX.exec(transform.trim());

  const args = values?.groups?.args
    ?.split(",")
    .map((value) => Number.parseFloat(value));

  if (args === undefined) {
    return 1;
  }

  const [a = 1, b = 0, c = 0, d = 1] =
    values?.groups?.three === undefined
      ? args
      : [args[0], args[1], args[4], args[5]];

  const scale = Math.sqrt(Math.abs(a * d - b * c));

  return Number.isFinite(scale) && scale > 0 ? scale : 1;
};

/**
 * How much the `scale` property scales areas, as one factor: the geometric mean of its x and y
 * (a single value scales both), 1 for `none`.
 *
 * @param scale - The computed `scale`.
 * @returns The scale, positive.
 */
export const scalePropertyScale = (scale: string) => {
  const [x, y = x] = scale
    .trim()
    .split(/\s+/u)
    .map((value) =>
      value.endsWith("%")
        ? Number.parseFloat(value) / 100
        : Number.parseFloat(value)
    );

  if (x === undefined || y === undefined) {
    return 1;
  }

  const factor = Math.sqrt(Math.abs(x * y));

  return Number.isFinite(factor) && factor > 0 ? factor : 1;
};

/**
 * Whether `scale` differs from 1 by enough to change what pastes.
 *
 * @param scale - A scale factor.
 * @returns Whether lengths need scaling.
 */
export const isScaled = (scale: number) => Math.abs(scale - 1) > 1e-3;

const length = (value: LengthValue, scale: number) =>
  value.units === "PIXELS"
    ? ({ ...value, value: value.value * scale } satisfies LengthValue)
    : value;

const scaledCharacter = (style: CharacterStyle, scale: number) =>
  ({
    ...style,
    size: style.size * scale,
    letterSpacing: length(style.letterSpacing, scale),
  }) satisfies CharacterStyle;

/**
 * A text layer drawn at `scale` (CSS `zoom`, or a `scale()` transform): computed font sizes, line
 * heights and letter spacing are the element's own, before the scale its box was measured with.
 *
 * @param layer - A text layer made from computed styles; changed in place.
 * @param scale - The element's scale.
 * @returns The layer.
 */
export const scaleTextLayer = (layer: SnapNode, scale: number) => {
  const { text } = layer;

  if (text === null || !isScaled(scale)) {
    return layer;
  }

  layer.text = {
    ...text,
    ...scaledCharacter(text, scale),
    lineHeight: length(text.lineHeight, scale),
    characterStyles: text.characterStyles.map((style) =>
      scaledCharacter(style, scale)
    ),
  } satisfies TextStyle;

  return layer;
};

/**
 * Padding read from a computed style, drawn at `scale`.
 *
 * @param padding - Top, right, bottom and left, unscaled.
 * @param scale - The element's scale.
 * @returns The padding as drawn.
 */
export const scaledPadding = (
  [top, right, bottom, left]: Padding,
  scale: number
) =>
  [top * scale, right * scale, bottom * scale, left * scale] satisfies Padding;

/**
 * An auto layout read from a computed style, its padding, gaps and grid tracks drawn at `scale`.
 *
 * @param layout - The layout, unscaled.
 * @param scale - The element's scale.
 * @returns The layout as drawn.
 */
export const scaledLayout = (layout: Layout | null, scale: number) => {
  if (layout === null || !isScaled(scale)) {
    return layout;
  }

  const spacing = {
    gap: layout.gap * scale,
    crossGap: layout.crossGap * scale,
    padding: scaledPadding(layout.padding, scale),
  };

  return layout.mode === "GRID"
    ? ({
        ...layout,
        ...spacing,
        cols: layout.cols.map((track) => track * scale),
        rows: layout.rows.map((track) => track * scale),
      } satisfies Layout)
    : ({ ...layout, ...spacing } satisfies Layout);
};

/**
 * Corner radii read from a computed style, drawn at `scale`.
 *
 * @param radius - The radii, unscaled.
 * @param scale - The element's scale.
 * @returns The radii as drawn.
 */
export const scaledRadius = (radius: Radius, scale: number) =>
  ({
    tl: radius.tl * scale,
    tr: radius.tr * scale,
    br: radius.br * scale,
    bl: radius.bl * scale,
  }) satisfies Radius;

/**
 * A border read from a computed style, drawn at `scale`.
 *
 * @param stroke - The border, unscaled.
 * @param scale - The element's scale.
 * @returns The border as drawn.
 */
export const scaledStroke = (stroke: Stroke | null, scale: number) => {
  if (stroke === null || !isScaled(scale)) {
    return stroke;
  }

  const { weights, dash } = stroke;

  return {
    ...stroke,
    weight: stroke.weight * scale,
    ...(dash !== undefined && {
      dash: dash.map((step) => step * scale),
    }),
    weights:
      weights === null
        ? null
        : [
            weights[0] * scale,
            weights[1] * scale,
            weights[2] * scale,
            weights[3] * scale,
          ],
  } satisfies Stroke;
};

const isShadowRoot = (node: Node): node is ShadowRoot =>
  node.nodeType === Node.DOCUMENT_FRAGMENT_NODE && "host" in node;

const flatParent = (el: Element) => {
  if (el.assignedSlot) {
    return el.assignedSlot;
  }

  const parent = el.parentNode;

  return parent !== null && isShadowRoot(parent)
    ? parent.host
    : el.parentElement;
};

/**
 * How much the transforms and `scale` of `el`'s ancestors (in the flat tree, through shadow roots
 * and slots) scale it, multiplied together.
 *
 * @param el - Any element.
 * @returns The scale its ancestors draw it at, 1 when none scales.
 */
export const ancestorScale = (el: Element) => {
  let scale = 1;

  for (let at = flatParent(el); at !== null; at = flatParent(at)) {
    scale *= ownScale(styleOf(at));
  }

  return scale;
};

/**
 * How much an element's own `transform` and `scale` scale it.
 *
 * @param style - Its computed style.
 * @returns The scale, 1 when neither scales.
 */
export const ownScale = (
  style: Pick<CSSStyleDeclaration, "transform" | "scale">
) =>
  transformScale(style.transform) * scalePropertyScale(style.scale || "none");
