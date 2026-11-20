import type { GradientStop, Paint, Rgba } from "@/src/capture/model";
import {
  linearGradientTransform,
  radialGradientTransform,
} from "@/src/fig/geometry";

export type ResolveColor = (css: string) => Rgba | null;

/** The arguments of the first `name(…)` in `css`, with nested parentheses kept. */
export const functionArguments = (css: string, name: string): string | null => {
  const start = css.indexOf(`${name}(`);
  if (start === -1) {
    return null;
  }
  let depth = 0;
  for (let i = start + name.length; i < css.length; i += 1) {
    if (css[i] === "(") {
      depth += 1;
    } else if (css[i] === ")") {
      depth -= 1;
      if (depth === 0) {
        return css.slice(start + name.length + 1, i);
      }
    }
  }
  return null;
};

/** `list` split at its top-level commas. */
export const splitTopLevel = (list: string): string[] => {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of list) {
    if (char === "(") {
      depth += 1;
    } else if (char === ")") {
      depth -= 1;
    }
    if (char === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  if (current.trim() !== "") {
    parts.push(current.trim());
  }
  return parts;
};

/**
 * Colour stops (`red`, `red 40%`) with the colours resolved; stops without a position spread
 * evenly. `null` when fewer than two colours resolve.
 */
export const parseStops = (
  parts: readonly string[],
  resolve: ResolveColor
): GradientStop[] | null => {
  const stops: { color: Rgba; position: number | null }[] = [];
  for (const part of parts) {
    const match = /(?:^|\s)(?<percent>-?[\d.]+)%\s*$/u.exec(part);
    const percent = match?.groups?.percent;
    const color = resolve(match ? part.slice(0, match.index).trim() : part);
    if (color) {
      stops.push({
        color,
        position:
          percent === undefined ? null : Number.parseFloat(percent) / 100,
      });
    }
  }
  if (stops.length < 2) {
    return null;
  }
  return stops
    .map(({ color, position }, i) => ({
      color,
      position: position ?? i / (stops.length - 1),
    }))
    .toSorted((a, b) => a.position - b.position);
};

/** The angle of the first of `sides` that `words` names, or `null`. */
const sideAngle = (
  words: readonly string[],
  sides: readonly (readonly [string, number])[]
): number | null => sides.find(([side]) => words.includes(side))?.[1] ?? null;

/** The angle of a `to …` direction, in degrees from "to top", clockwise. */
export const directionAngle = (direction: string): number => {
  const words = direction
    .toLowerCase()
    .replace(/^to\s+/u, "")
    .trim()
    .split(/\s+/u);
  const vertical = sideAngle(words, [
    ["top", 0],
    ["bottom", 180],
  ]);
  const horizontal = sideAngle(words, [
    ["left", 270],
    ["right", 90],
  ]);
  if (vertical === null) {
    return horizontal ?? 180;
  }
  if (horizontal === null) {
    return vertical;
  }
  if (vertical === 0) {
    return horizontal === 90 ? 45 : 315;
  }
  return horizontal === 90 ? 135 : 225;
};

const DEGREES = /^(?<degrees>[\d.]+)deg$/iu;

const linearPaint = (args: string, resolve: ResolveColor): Paint | null => {
  const parts = splitTopLevel(args);
  const [first = ""] = parts;
  const hasDirection = DEGREES.test(first) || /^to\s/iu.test(first);
  const stops = parseStops(hasDirection ? parts.slice(1) : parts, resolve);
  if (!stops) {
    return null;
  }
  const degrees = DEGREES.exec(first)?.groups?.degrees;
  let angle = 180;
  if (degrees !== undefined) {
    angle = Number.parseFloat(degrees);
  } else if (hasDirection) {
    angle = directionAngle(first);
  }
  return {
    type: "GRADIENT_LINEAR",
    stops,
    transform: linearGradientTransform(angle),
    opacity: 1,
  };
};

const radialPaint = (args: string, resolve: ResolveColor): Paint | null => {
  const stops = parseStops(
    splitTopLevel(args).filter(
      (part) => !/^(?:circle|ellipse|closest|farthest|at\s)/iu.test(part)
    ),
    resolve
  );
  return stops
    ? {
        type: "GRADIENT_RADIAL",
        stops,
        transform: radialGradientTransform(),
        opacity: 1,
      }
    : null;
};

/**
 * The paint for a `background-image` gradient: the first linear one, else the first radial one.
 * Shape and position of radial gradients are not kept: they fill the box from its centre.
 */
export const gradientPaint = (
  backgroundImage: string,
  resolve: ResolveColor
): Paint | null => {
  const linear = functionArguments(backgroundImage, "linear-gradient");
  if (linear !== null && linear !== "") {
    return linearPaint(linear, resolve);
  }
  const radial = functionArguments(backgroundImage, "radial-gradient");
  if (radial !== null && radial !== "") {
    return radialPaint(radial, resolve);
  }
  return null;
};

/** Whether `background-image` holds a gradient, which takes the place of any `url()` image. */
export const hasGradient = (backgroundImage: string): boolean =>
  [
    functionArguments(backgroundImage, "linear-gradient"),
    functionArguments(backgroundImage, "radial-gradient"),
  ].some((args) => args !== null && args !== "");

/** The first `url(…)` in `background-image`. */
export const backgroundUrl = (backgroundImage: string): string | null =>
  /url\((?<quote>['"]?)(?<url>[^'")]+)\k<quote>\)/iu.exec(backgroundImage)
    ?.groups?.url ?? null;
