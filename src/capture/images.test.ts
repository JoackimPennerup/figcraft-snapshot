// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "@effect/vitest";

import {
  ImageStore,
  dataUriBytes,
  imageElementSource,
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

describe(imageElementSource, () => {
  it("keeps the file of an image the page shows instead of redrawing it", async () => {
    // GIVEN a JPEG <img> whose file its URL hands back
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
    const image = document.createElement("img");
    image.src = "https://cdn.example/photo.jpg";

    // WHEN reading its image
    const bytes = await imageElementSource(
      image,
      async () => await Promise.resolve(jpeg)
    )();

    // THEN its own JPEG comes back, not a PNG drawn from it
    expect(bytes).toStrictEqual(jpeg);
  });

  it("falls back to the file when the image isn't drawn on the page", async () => {
    // GIVEN an <img> still loading, whose file comes back as an SVG redrawn to a PNG
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 9]);
    const image = document.createElement("img");
    image.src = "https://cdn.example/icon.svg";

    // WHEN reading its image
    const bytes = await imageElementSource(
      image,
      async () => await Promise.resolve(png)
    )();

    // THEN the file's bytes come back
    expect(bytes).toStrictEqual(png);
  });
});

describe(ImageStore, () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fetches each URL once however many layers use it", async () => {
    // GIVEN a host serving a PNG, counting its requests
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
    const fetched: string[] = [];

    vi.stubGlobal("fetch", async (url: string) => {
      fetched.push(url);

      return await Promise.resolve(
        new Response(png, { headers: { "content-type": "image/png" } })
      );
    });

    const store = new ImageStore();

    // WHEN three layers read the same background image
    const files = await Promise.all(
      [1, 2, 3].map(async () => await store.file("https://cdn.example/bg.png"))
    );

    // THEN it was fetched once, and each layer has its bytes
    expect([fetched, files]).toStrictEqual([
      ["https://cdn.example/bg.png"],
      [png, png, png],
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
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps the font the page's CSS gave its text", async () => {
    // GIVEN an inline svg whose text takes its font from the page
    document.body.innerHTML = `<div style="font: italic 600 14px Helvetica, sans-serif"><svg><text x="0" y="10">Sign in</text></svg></div>`;
    const svg = document.querySelector("svg");

    // WHEN copying it as a standalone document
    const markup = svg && (await standaloneSvg(svg, { width: 60, height: 20 }));

    // THEN its text carries the family, size, weight and style
    const text = new DOMParser()
      .parseFromString(markup ?? "", "image/svg+xml")
      .querySelector("text");

    expect(text?.getAttribute("style")).toContain("font-size:14px");
    expect(text?.getAttribute("style")).toContain("font-weight:600");
    expect(text?.getAttribute("style")).toContain("font-style:italic");
    expect(text?.getAttribute("style")).toContain("font-family:Helvetica");
  });

  it("copies shared sprite symbols and their nested references once", async () => {
    // GIVEN a repeated icon whose symbol, path and gradient live in a separate SVG
    document.body.innerHTML = `<svg hidden><defs>
      <linearGradient id="paint"><stop stop-color="red"/></linearGradient>
      <path id="shape" d="M0 0H10V10Z" fill="url(#paint)"/>
      <symbol id="icon" viewBox="0 0 10 10"><use href="#shape"/></symbol>
      </defs></svg><svg id="pick"><use href="#icon"/><use href="#icon"/></svg>`;
    const [, svg] = document.querySelectorAll("svg");

    // WHEN serializing the selected SVG on its own
    const markup = svg && (await standaloneSvg(svg, { width: 20, height: 20 }));
    const doc = new DOMParser().parseFromString(markup ?? "", "image/svg+xml");
    const symbol = doc.querySelector("symbol");
    const path = doc.querySelector("path");
    const paint = doc.querySelector("stop")?.parentElement;

    // THEN both instances point to one symbol, whose geometry and gradient also resolve
    expect(doc.querySelectorAll("symbol")).toHaveLength(1);
    expect(symbol?.getAttribute("viewBox")).toBe("0 0 10 10");
    expect(
      [...doc.querySelectorAll("svg > use")].map((use) =>
        use.getAttribute("href")
      )
    ).toStrictEqual([`#${symbol?.id}`, `#${symbol?.id}`]);
    expect(symbol?.querySelector("use")?.getAttribute("href")).toBe(
      `#${path?.id}`
    );
    expect(path?.getAttribute("fill")).toBe(`url(#${paint?.id})`);
  });

  it("fetches a same-origin external sprite once and rewrites its instance links", async () => {
    // GIVEN two references to one external sprite and one to a different origin
    document.body.innerHTML = `<svg xmlns:xlink="http://www.w3.org/1999/xlink">
      <use href="/icons.svg#icon"/><use xlink:href="/icons.svg#icon"/>
      <use href="https://elsewhere.example/icons.svg#icon"/></svg>`;
    const svg = document.querySelector("svg");

    const fetchSprite = vi.fn<typeof fetch>(
      async () =>
        await Promise.resolve(
          new Response(
            `<svg xmlns="http://www.w3.org/2000/svg"><symbol id="icon" viewBox="0 0 2 2"><path d="M0 0H2V2Z"/></symbol></svg>`
          )
        )
    );

    vi.stubGlobal("fetch", fetchSprite);

    // WHEN serializing the selected SVG
    const markup = svg && (await standaloneSvg(svg, { width: 20, height: 20 }));
    const doc = new DOMParser().parseFromString(markup ?? "", "image/svg+xml");
    const symbol = doc.querySelector("symbol");

    // THEN the same-origin instances reference the embedded symbol, without fetching cross-origin
    expect(fetchSprite).toHaveBeenCalledExactlyOnceWith(
      new URL("/icons.svg", document.URL).href,
      expect.objectContaining({ mode: "same-origin" })
    );
    expect(symbol?.querySelector("path")).not.toBeNull();
    expect(
      [...doc.querySelectorAll("svg > use")].map((use) =>
        use.getAttribute("href")
      )
    ).toStrictEqual([
      `#${symbol?.id}`,
      `#${symbol?.id}`,
      "https://elsewhere.example/icons.svg#icon",
    ]);
  });
});
