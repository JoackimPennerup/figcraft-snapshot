// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "@effect/vitest";

import {
  ImageStore,
  dataUriBytes,
  isRasterImage,
  standaloneSvg,
  urlSource,
  videoSource,
} from "@/src/capture/images";

// A fetch that never answers, only rejecting when its request is aborted.
const hangingFetch = async (_url: RequestInfo | URL, init?: RequestInit) => {
  const { promise, reject } = Promise.withResolvers<Response>();
  init?.signal?.addEventListener("abort", () => {
    reject(init.signal?.reason);
  });

  return await promise;
};

describe(urlSource, () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("gives up on an image host that never answers", async () => {
    // GIVEN a host that hangs, and a 20ms timeout
    vi.stubGlobal("fetch", hangingFetch);
    const store = new ImageStore();

    // WHEN reading an image from it
    const paint = await store.paint(
      urlSource("https://slow.example/a.png", 20),
      "FILL"
    );

    // THEN the image is left out instead of holding up the capture
    expect(paint).toBeNull();
  });
});

describe(videoSource, () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("falls back to the poster of a video with no frame yet", async () => {
    // GIVEN a video that hasn't loaded, with a PNG poster
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
    const fetched: string[] = [];

    vi.stubGlobal("fetch", async (url: string) => {
      fetched.push(url);

      return await Promise.resolve(
        new Response(png, { headers: { "content-type": "image/png" } })
      );
    });

    const video = document.createElement("video");
    video.poster = "https://cdn.example/poster.png";

    // WHEN reading its image
    const bytes = await videoSource(video)();

    // THEN the poster is fetched and its bytes come back
    expect([fetched, bytes]).toStrictEqual([
      ["https://cdn.example/poster.png"],
      png,
    ]);
  });
});

describe(dataUriBytes, () => {
  it("decodes base64 and percent-encoded data the same way", () => {
    // GIVEN the same SVG as base64 and percent-encoded
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"/>';
    const base64 = `data:image/svg+xml;base64,${btoa(svg)}`;
    const percent = `data:image/svg+xml,${encodeURIComponent(svg)}`;

    // WHEN decoding both
    const decoded = [base64, percent].map((uri) =>
      new TextDecoder().decode(dataUriBytes(uri))
    );

    // THEN both are the SVG, where percent-encoding used to throw
    expect(decoded).toStrictEqual([svg, svg]);
  });

  it("keeps percent-encoded bytes that aren't UTF-8", () => {
    // GIVEN a byte that is no valid UTF-8 on its own
    const uri = "data:application/octet-stream,%FFa";

    // WHEN decoding it
    const bytes = [...dataUriBytes(uri)];

    // THEN the byte comes through as itself
    expect(bytes).toStrictEqual([0xff, 0x61]);
  });
});

describe(isRasterImage, () => {
  it("knows the formats FigCraft decodes by their first bytes", () => {
    // GIVEN the starts of a PNG, a JPEG, a GIF, a WebP and an SVG
    const files = [
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a],
      [0xff, 0xd8, 0xff, 0xe0],
      [0x47, 0x49, 0x46, 0x38, 0x39, 0x61],
      [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50],
      [...new TextEncoder().encode("<svg ")],
    ].map((bytes) => new Uint8Array(bytes));

    // WHEN checking each
    const raster = files.map(isRasterImage);

    // THEN only the SVG needs redrawing
    expect(raster).toStrictEqual([true, true, true, true, false]);
  });
});

describe(standaloneSvg, () => {
  it("keeps the font the page's CSS gave its text", () => {
    // GIVEN an inline svg whose text takes its font from the page
    document.body.innerHTML = `<div style="font: italic 600 14px Helvetica, sans-serif"><svg><text x="0" y="10">Sign in</text></svg></div>`;
    const svg = document.querySelector("svg");

    // WHEN copying it as a standalone document
    const markup = svg && standaloneSvg(svg, { width: 60, height: 20 });

    // THEN its text carries the family, size, weight and style
    const text = new DOMParser()
      .parseFromString(markup ?? "", "image/svg+xml")
      .querySelector("text");

    expect(text?.getAttribute("style")).toContain("font-size:14px");
    expect(text?.getAttribute("style")).toContain("font-weight:600");
    expect(text?.getAttribute("style")).toContain("font-style:italic");
    expect(text?.getAttribute("style")).toContain("font-family:Helvetica");
  });
});
