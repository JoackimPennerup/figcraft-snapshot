import {
  centreOf,
  functionArguments,
  splitTopLevel,
} from "@/src/capture/gradient";
import { elementPath, transformSubpaths } from "@/src/capture/svg-geometry";
import type { Subpath } from "@/src/capture/svg-geometry";

/** A clip path's outline in its box's pixels, and how it fills. */
export interface ClipOutline {
  readonly subs: readonly Subpath[];
  readonly nonZero: boolean;
}

/** What `clipPathOutline` returns for a clip path it can't read. */
export const UNREADABLE = "unreadable";

const CLIP_FUNCTIONS = [
  "circle",
  "ellipse",
  "inset",
  "polygon",
  "path",
] as const;

type ClipFunction = (typeof CLIP_FUNCTIONS)[number];

const words = (text: string) =>
  text
    .toLowerCase()
    .trim()
    .split(/\s+/u)
    .filter((word) => word !== "");

const lengthIn = (token: string, reference: number, scale: number) => {
  const match = /^(?<value>-?[\d.]+)(?<unit>px|%)$/u.exec(token)?.groups;

  if (match?.value === undefined) {
    return null;
  }

  const value = Number.parseFloat(match.value);

  return match.unit === "%" ? (value * reference) / 100 : value * scale;
};

const scaledTokens = (tokens: readonly string[], scale: number) =>
  tokens.map((token) =>
    token.endsWith("px") ? `${Number.parseFloat(token) * scale}px` : token
  );

const centreAt = (
  tokens: readonly string[],
  w: number,
  h: number,
  scale: number
) => {
  const at = tokens.indexOf("at");

  return at === -1
    ? ([w / 2, h / 2] as const)
    : centreOf(scaledTokens(tokens.slice(at + 1), scale), w, h);
};

const sideRadius = (
  token: string | undefined,
  near: number,
  far: number,
  reference: number,
  scale: number
) => {
  if (token === undefined || token === "closest-side") {
    return near;
  }

  return token === "farthest-side" ? far : lengthIn(token, reference, scale);
};

const ovalPath = (
  tag: "circle" | "ellipse",
  [cx, cy]: readonly [number, number],
  rx: number,
  ry: number
) =>
  elementPath(tag, (name) => {
    const values = new Map([
      ["cx", cx],
      ["cy", cy],
      ["r", rx],
      ["rx", rx],
      ["ry", ry],
    ]);

    return String(values.get(name) ?? 0);
  });

const circlePath = (args: string, w: number, h: number, scale: number) => {
  const tokens = words(args);
  const centre = centreAt(tokens, w, h, scale);
  const [cx, cy] = centre;
  const radiusToken = tokens[0] === "at" ? undefined : tokens[0];

  const r = sideRadius(
    radiusToken,
    Math.min(cx, w - cx, cy, h - cy),
    Math.max(cx, w - cx, cy, h - cy),
    Math.hypot(w, h) / Math.SQRT2,
    scale
  );

  return r === null || r <= 0 ? null : ovalPath("circle", centre, r, r);
};

const ellipsePath = (args: string, w: number, h: number, scale: number) => {
  const tokens = words(args);
  const centre = centreAt(tokens, w, h, scale);
  const [cx, cy] = centre;
  const at = tokens.indexOf("at");
  const radii = at === -1 ? tokens : tokens.slice(0, at);

  const rx = sideRadius(
    radii[0],
    Math.min(cx, w - cx),
    Math.max(cx, w - cx),
    w,
    scale
  );

  const ry = sideRadius(
    radii[1],
    Math.min(cy, h - cy),
    Math.max(cy, h - cy),
    h,
    scale
  );

  return rx === null || ry === null || rx <= 0 || ry <= 0
    ? null
    : ovalPath("ellipse", centre, rx, ry);
};

const insetPath = (args: string, w: number, h: number, scale: number) => {
  const tokens = words(args);
  const round = tokens.indexOf("round");
  const sides = round === -1 ? tokens : tokens.slice(0, round);
  const [top = "0px", right = top, bottom = top, left = right] = sides;
  const t = lengthIn(top, h, scale);
  const r = lengthIn(right, w, scale);
  const b = lengthIn(bottom, h, scale);
  const l = lengthIn(left, w, scale);
  const radius = round === -1 ? "0px" : (tokens[round + 1] ?? "0px");
  const corner = lengthIn(radius, Math.min(w, h), scale) ?? 0;

  if (t === null || r === null || b === null || l === null) {
    return null;
  }

  if (t === 0 && r === 0 && b === 0 && l === 0 && corner === 0) {
    return [];
  }

  const values = new Map([
    ["x", l],
    ["y", t],
    ["width", w - l - r],
    ["height", h - t - b],
    ["rx", corner],
    ["ry", corner],
  ]);

  return w - l - r <= 0 || h - t - b <= 0
    ? null
    : elementPath("rect", (name) => String(values.get(name) ?? 0));
};

const fillRuleOf = (parts: readonly string[]) => {
  const [first = ""] = parts;
  const rule = first.trim().toLowerCase();

  return rule === "evenodd" || rule === "nonzero"
    ? { nonZero: rule === "nonzero", rest: parts.slice(1) }
    : { nonZero: true, rest: parts };
};

const polygonOutline = (args: string, w: number, h: number, scale: number) => {
  const { nonZero, rest } = fillRuleOf(splitTopLevel(args));
  const points: number[] = [];

  for (const point of rest) {
    const [x = "", y = ""] = words(point);
    const px = lengthIn(x, w, scale);
    const py = lengthIn(y, h, scale);

    if (px === null || py === null) {
      return null;
    }

    points.push(px, py);
  }

  const subs =
    points.length < 6
      ? null
      : elementPath("polygon", (name) =>
          name === "points" ? points.join(" ") : null
        );

  return subs === null ? null : ({ subs, nonZero } satisfies ClipOutline);
};

const unquoted = (text: string) => {
  const trimmed = text.trim();
  const [quote] = trimmed;

  return (quote === '"' || quote === "'") && trimmed.endsWith(quote)
    ? trimmed.slice(1, -1)
    : null;
};

const pathOutline = (args: string, scale: number) => {
  const { nonZero, rest } = fillRuleOf(splitTopLevel(args));
  const d = unquoted(rest[0] ?? "");

  const subs =
    d === null
      ? null
      : elementPath("path", (name) => (name === "d" ? d : null));

  return subs === null
    ? null
    : ({
        subs: transformSubpaths(subs, [scale, 0, 0, scale, 0, 0]),
        nonZero,
      } satisfies ClipOutline);
};

const OVALS = {
  circle: circlePath,
  ellipse: ellipsePath,
  inset: insetPath,
} as const;

const outlineIn = (
  name: ClipFunction,
  args: string,
  w: number,
  h: number,
  scale: number
) => {
  if (name === "polygon") {
    return polygonOutline(args, w, h, scale);
  }

  if (name === "path") {
    return pathOutline(args, scale);
  }

  const subs = OVALS[name](args, w, h, scale);

  return subs === null ? null : ({ subs, nonZero: true } satisfies ClipOutline);
};

/**
 * The outline a computed `clip-path` clips a `w`×`h` border box to: `circle()`, `ellipse()`,
 * `inset()` (its corners rounded by the first radius), `polygon()` and `path()`, in the box's
 * pixels. `px` lengths are drawn at `scale`. `null` for `none` (or an `inset(0)` that clips
 * nothing), and `UNREADABLE` for what can't be read: `url()` references, other reference boxes,
 * and functions it doesn't know.
 *
 * @param clipPath - The computed `clip-path`.
 * @param w - The border box's width as drawn.
 * @param h - The border box's height as drawn.
 * @param scale - The element's scale.
 * @returns The outline, `null` without one, or `UNREADABLE`.
 */
export const clipPathOutline = (
  clipPath: string,
  w: number,
  h: number,
  scale = 1
) => {
  const value = clipPath.trim();

  if (value === "" || value === "none") {
    return null;
  }

  const name = CLIP_FUNCTIONS.find((clip) => value.startsWith(`${clip}(`));
  const args = name === undefined ? null : functionArguments(value, name);

  if (name === undefined || args === null) {
    return UNREADABLE;
  }

  const after = value.slice(name.length + args.length + 2).trim();

  if (after !== "" && after !== "border-box") {
    return UNREADABLE;
  }

  const outline = outlineIn(name, args, w, h, scale);

  if (outline === null) {
    return UNREADABLE;
  }

  return outline.subs.length === 0 ? null : outline;
};
