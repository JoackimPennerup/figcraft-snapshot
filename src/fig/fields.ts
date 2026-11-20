import type { Affine } from "@/src/fig/geometry";

/** Guid sessions: 0 is the document, layers and pages use LAYERS, grid tracks use AUX. */
export const DOCUMENT_SESSION = 0;
export const LAYERS = 1;
export const AUX = 2;

// oxlint-disable-next-line typescript/consistent-type-definitions -- kiwi records need the implicit index signature only a type has
export type Guid = {
  readonly sessionID: number;
  readonly localID: number;
};

export const guid = (sessionID: number, localID: number): Guid => ({
  sessionID,
  localID,
});

export const color = (r: number, g: number, b: number, a: number) => ({
  r,
  g,
  b,
  a,
});

const round3 = (value: number): number => Number(value.toFixed(3));

export const vector = (x: number, y: number) => ({
  x: round3(x),
  y: round3(y),
});

export const matrix = (m: Affine) => ({
  m00: m[0],
  m01: m[2],
  m02: m[4],
  m10: m[1],
  m11: m[3],
  m12: m[5],
});

export const translate = (x: number, y: number) => matrix([1, 0, 0, 1, x, y]);

/** A position string (4 base-94 digits from `!`) that sorts as child `index` among its siblings. */
export const position = (index: number): string => {
  let rest = index;
  let out = "";
  for (let digit = 0; digit < 4; digit += 1) {
    out = String.fromCodePoint(33 + (rest % 94)) + out;
    rest = Math.floor(rest / 94);
  }
  return out;
};
