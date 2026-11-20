import type { Paint, ScaleMode } from "@/src/capture/model";
import type { ArchiveImage } from "@/src/fig/archive";

/** Where an image's bytes come from; `null` (or a throw) when they can't be read. */
export type ImageSource = () => Uint8Array | null | Promise<Uint8Array | null>;

/** The bytes of a base64 `data:` URI. */
export const dataUriBytes = (uri: string): Uint8Array => {
  const binary = atob(uri.slice(uri.indexOf(",") + 1));
  return Uint8Array.from(binary, (char) => char.codePointAt(0) ?? 0);
};

export const sha1Hex = async (bytes: Uint8Array): Promise<string> => {
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-1", new Uint8Array(bytes))
  );
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join(
    ""
  );
};

const canvasPng = (draw: (canvas: HTMLCanvasElement) => void): Uint8Array => {
  const canvas = document.createElement("canvas");
  draw(canvas);
  return dataUriBytes(canvas.toDataURL("image/png"));
};

/** Fetched without credentials; a cross-origin image without CORS fails. */
export const urlSource =
  (url: string): ImageSource =>
  async () => {
    if (url.startsWith("data:")) {
      return dataUriBytes(url);
    }
    const response = await fetch(url, { mode: "cors", credentials: "omit" });
    return response.ok ? new Uint8Array(await response.arrayBuffer()) : null;
  };

/** The image as decoded on the page, else fetched from its source. */
export const imageElementSource =
  (image: HTMLImageElement): ImageSource =>
  async () => {
    if (image.complete && image.naturalWidth > 0) {
      try {
        return canvasPng((canvas) => {
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          canvas.getContext("2d")?.drawImage(image, 0, 0);
        });
      } catch {
        // A cross-origin image taints the canvas: try fetching it instead.
      }
    }
    const src = image.currentSrc || image.src;
    return src === "" ? null : await urlSource(src)();
  };

export const canvasSource =
  (canvas: HTMLCanvasElement): ImageSource =>
  () =>
    dataUriBytes(canvas.toDataURL("image/png"));

const loadImage = async (src: string): Promise<HTMLImageElement> => {
  const image = new Image();
  const { promise, resolve, reject } =
    Promise.withResolvers<HTMLImageElement>();
  image.addEventListener("load", () => {
    resolve(image);
  });
  image.addEventListener("error", () => {
    reject(new Error("the SVG did not load as an image"));
  });
  image.src = src;
  return await promise;
};

const utf8Base64 = (text: string): string => {
  let binary = "";
  for (const byte of new TextEncoder().encode(text)) {
    binary += String.fromCodePoint(byte);
  }
  return btoa(binary);
};

/** An inline `<svg>` rasterised at its size on the page. */
export const inlineSvgSource =
  (svg: Element): ImageSource =>
  async () => {
    const clone = svg.cloneNode(true);
    if (!(clone instanceof Element)) {
      return null;
    }
    for (const script of clone.querySelectorAll("script")) {
      script.remove();
    }
    // An SVG loaded as an image is parsed as XML: it needs its namespace.
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const image = await loadImage(
      `data:image/svg+xml;base64,${utf8Base64(clone.outerHTML)}`
    );
    const box = svg.getBoundingClientRect();
    return canvasPng((canvas) => {
      canvas.width = Math.max(1, box.width) || image.naturalWidth || 64;
      canvas.height = Math.max(1, box.height) || image.naturalHeight || 64;
      canvas
        .getContext("2d")
        ?.drawImage(image, 0, 0, canvas.width, canvas.height);
    });
  };

/** The images a capture's paints use, once each, keyed by their SHA-1. */
export class ImageStore {
  readonly #images = new Map<string, ArchiveImage>();

  /** An image paint for what `source` reads, or `null` when it reads nothing. */
  async paint(
    source: ImageSource,
    scaleMode: ScaleMode
  ): Promise<Paint | null> {
    try {
      const bytes = await source();
      if (!bytes || bytes.length === 0) {
        return null;
      }
      const hex = await sha1Hex(bytes);
      if (!this.#images.has(hex)) {
        this.#images.set(hex, { hex, bytes });
      }
      return { type: "IMAGE", hashHex: hex, scaleMode, opacity: 1 };
    } catch {
      return null;
    }
  }

  values(): IterableIterator<ArchiveImage> {
    return this.#images.values();
  }
}
