import type { Rgba } from "@/src/capture/model";

let probe: CanvasRenderingContext2D | null | undefined;

const probeContext = (): CanvasRenderingContext2D | null => {
  if (probe === undefined) {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    probe = canvas.getContext("2d", { willReadFrequently: true });
  }
  return probe;
};

const RED = /^(?:#ff0000|red|rgb\(255,\s*0,\s*0\))$/iu;

/**
 * Any CSS colour (named, hex, `rgb()`, `oklch()`, …) as RGBA, read back from a 1×1 canvas;
 * `null` for none, transparent, or what the canvas doesn't take as a colour.
 */
export const cssColor = (value: string): Rgba | null => {
  const css = value.trim();
  if (css === "" || css === "none" || css === "transparent") {
    return null;
  }
  const context = probeContext();
  if (!context) {
    return null;
  }
  try {
    context.clearRect(0, 0, 1, 1);
    // A value the canvas rejects leaves the red set first.
    context.fillStyle = "#ff0000";
    context.fillStyle = css;
    if (RED.test(context.fillStyle) && !/^(?:#ff0000|red)$/iu.test(css)) {
      return null;
    }
    context.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0, a = 0] = context.getImageData(0, 0, 1, 1).data;
    if (a === 0) {
      return null;
    }
    return { r: r / 255, g: g / 255, b: b / 255, a: a / 255 };
  } catch {
    return null;
  }
};
