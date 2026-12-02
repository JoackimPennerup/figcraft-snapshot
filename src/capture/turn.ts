import type { SnapNode } from "@/src/capture/model";

/** How an element turns: its rotation, and the even scale its `transform` draws it at. */
export interface Turn {
  /** Degrees clockwise. */
  readonly degrees: number;
  /** The scale its own `transform` adds, kept while it is measured. */
  readonly scale: number;
}

const MATRIX = /^matrix(?<three>3d)?\((?<args>[^)]*)\)$/u;

const linearOf = (transform: string) => {
  const values = MATRIX.exec(transform.trim());

  const args = values?.groups?.args
    ?.split(",")
    .map((value) => Number.parseFloat(value));

  if (args === undefined) {
    return null;
  }

  const [a = 1, b = 0, c = 0, d = 1] =
    values?.groups?.three === undefined
      ? args
      : [args[0], args[1], args[4], args[5]];

  return { a, b, c, d };
};

const ROTATE = /^(?:z\s+|0\s+0\s+1\s+)?(?<value>-?[\d.]+)deg$/u;

const rotatePropertyDegrees = (rotate: string) => {
  const value = rotate.trim();

  if (value === "" || value === "none") {
    return 0;
  }

  const degrees = ROTATE.exec(value)?.groups?.value;

  return degrees === undefined ? null : Number.parseFloat(degrees);
};

const EPSILON = 1e-4;

/**
 * How an element turns, from its computed `transform` and `rotate`: `null` when it doesn't, or
 * when it also skews, flips or scales unevenly, which a rotated layer can't show. A `transform`
 * that rotates draws `matrix(s·cos, s·sin, −s·sin, s·cos, …)`.
 *
 * @param style - The element's computed `transform` and `rotate`.
 * @returns The turn, or `null`.
 */
export const turnOf = (
  style: Pick<CSSStyleDeclaration, "transform" | "rotate">
) => {
  const property = rotatePropertyDegrees(style.rotate || "none");
  const linear = linearOf(style.transform);

  if (property === null) {
    return null;
  }

  if (linear === null) {
    return property === 0
      ? null
      : ({ degrees: property, scale: 1 } satisfies Turn);
  }

  const { a, b, c, d } = linear;
  const scale = Math.hypot(a, b);

  if (
    scale < EPSILON ||
    Math.abs(a - d) > EPSILON * scale ||
    Math.abs(b + c) > EPSILON * scale
  ) {
    return null;
  }

  const degrees = property + (Math.atan2(b, a) * 180) / Math.PI;

  return Math.abs(degrees % 360) < EPSILON
    ? null
    : ({ degrees, scale } satisfies Turn);
};

/** Where a turned element was measured unturned, and where the browser draws it. */
export interface TurnedBoxes {
  /** Its border box with the turn taken off, as its layer was measured. */
  readonly box: DOMRectReadOnly;
  /** The box around it as the browser draws it, turned. */
  readonly drawn: DOMRectReadOnly;
  /** The box its layer is placed relative to. */
  readonly parent: DOMRectReadOnly;
}

const centre = (rect: DOMRectReadOnly, parent: DOMRectReadOnly) =>
  [
    rect.left - parent.left + rect.width / 2,
    rect.top - parent.top + rect.height / 2,
  ] as const;

/**
 * Turns a layer measured with its element's turn taken off back to where the browser draws it: by
 * `degrees` about the element's centre, which lands at the centre of the box drawn around it (a
 * turned rectangle's centre is that box's centre, whatever its `transform-origin`). The layer may
 * be the element's text rather than the element, so its own centre turns about the element's. It
 * becomes absolute, as transforms don't move what flows around it.
 *
 * @param layer - The element's layer, placed unturned; changed in place.
 * @param degrees - The turn, clockwise.
 * @param boxes - Where the element was measured and is drawn.
 * @returns The layer.
 */
export const turnLayer = (
  layer: SnapNode,
  degrees: number,
  { box, drawn, parent }: TurnedBoxes
) => {
  const [ex, ey] = centre(box, parent);
  const [dx, dy] = centre(drawn, parent);
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const ox = layer.x + layer.w / 2 - ex;
  const oy = layer.y + layer.h / 2 - ey;

  layer.x = dx + ox * cos - oy * sin - layer.w / 2;
  layer.y = dy + ox * sin + oy * cos - layer.h / 2;
  layer.rotation += degrees;
  layer.positioned = true;

  return layer;
};

/**
 * Whether an element has an inline style to set, from any window: HTML and SVG elements do.
 *
 * @param el - The element.
 * @returns Whether it has `style`.
 */
export const hasInlineStyle = (
  el: Element
): el is Element & ElementCSSInlineStyle => "style" in el;

/**
 * Whether an element turns in a way its layer doesn't show: a rotating or skewing `transform`
 * or a `rotate`, still set when it is measured.
 *
 * @param style - The element's computed `transform` and `rotate`.
 * @returns Whether it turns.
 */
export const turnsUnshown = (
  style: Pick<CSSStyleDeclaration, "transform" | "rotate">
) => {
  const linear = linearOf(style.transform);

  return (
    (linear !== null &&
      (Math.abs(linear.b) > EPSILON || Math.abs(linear.c) > EPSILON)) ||
    rotatePropertyDegrees(style.rotate || "none") !== 0
  );
};

const flushStyle = (el: ElementCSSInlineStyle & Element) =>
  el.ownerDocument.defaultView?.getComputedStyle(el).transform;

/**
 * Takes an element's turn off while it is measured: its `rotate` off and its `transform` down to
 * the even scale it draws at, inline and `!important` so animations don't win, with transitions
 * off so the change is immediate. The restore puts the turn back before the element's own
 * `style` attribute, so the turn comes back without a transition.
 *
 * @param el - The element.
 * @param turn - How it turns.
 * @returns Puts its `style` attribute back as it was.
 */
export const unturn = (el: ElementCSSInlineStyle & Element, turn: Turn) => {
  const attribute = el.getAttribute("style");

  const saved = ["transform", "rotate"].map((name) => ({
    name,
    value: el.style.getPropertyValue(name),
    priority: el.style.getPropertyPriority(name),
  }));

  el.style.setProperty("transition", "none", "important");
  el.style.setProperty("rotate", "none", "important");

  el.style.setProperty(
    "transform",
    Math.abs(turn.scale - 1) < EPSILON ? "none" : `scale(${turn.scale})`,
    "important"
  );

  flushStyle(el);

  return () => {
    for (const { name, value, priority } of saved) {
      if (value === "") {
        el.style.removeProperty(name);
      } else {
        el.style.setProperty(name, value, priority);
      }
    }

    flushStyle(el);
    // WARNING: Chrome writes inline style changes to the attribute lazily; reading it now keeps a late write from leaving `style=""` behind.
    el.getAttribute("style");

    if (attribute === null) {
      el.removeAttribute("style");
    } else {
      el.setAttribute("style", attribute);
    }
  };
};
