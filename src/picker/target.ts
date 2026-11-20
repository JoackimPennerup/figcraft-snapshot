/** A move of the picked element with the arrow keys. */
export type Step = "parent" | "child" | "previous" | "next";

export const STEP_KEYS: Readonly<Partial<Record<string, Step>>> = {
  ArrowUp: "parent",
  ArrowDown: "child",
  ArrowLeft: "previous",
  ArrowRight: "next",
};

/** The page's own roots can't be picked: a snapshot is of an element on the page. */
export const isPickable = (el: Element): boolean =>
  el !== el.ownerDocument.documentElement && el !== el.ownerDocument.body;

const neighbour = (from: Element, step: Step): Element | null => {
  switch (step) {
    case "parent": {
      return from.parentElement;
    }
    case "child": {
      return from.firstElementChild;
    }
    case "previous": {
      return from.previousElementSibling;
    }
    case "next": {
      return from.nextElementSibling;
    }
    default: {
      return null;
    }
  }
};

/** The element one `step` from `from`, or `undefined` when there is none to pick there. */
export const stepFrom = (from: Element, step: Step): Element | undefined => {
  const to = neighbour(from, step);
  return to && isPickable(to) ? to : undefined;
};

const selectorHint = (el: Element): string => {
  if (el.id) {
    return `#${el.id}`;
  }
  const [first] = el.classList;
  return first === undefined ? "" : `.${first}`;
};

/** The picker's label for `el`: its tag, id or first class, and its size, like `div.card · 320 × 180`. */
export const describeElement = (
  el: Element,
  size: { readonly width: number; readonly height: number }
): string =>
  `${el.tagName.toLowerCase()}${selectorHint(el)} · ${Math.round(size.width)} × ${Math.round(size.height)}`;
