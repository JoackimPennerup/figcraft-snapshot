// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "@effect/vitest";

import { copyFigmaPage, isFigmaCopy } from "@/src/canvas/figma";

const stubFigma = (children: readonly unknown[], selection: unknown[]) => {
  const page = { children, selection };
  vi.stubGlobal("figma", { currentPage: page });

  return page;
};

const stubCopy = (copies: boolean, during: () => void = () => null) => {
  const execCommand = vi.fn<(command: string) => boolean>(() => {
    during();

    return copies;
  });

  Object.defineProperty(document, "execCommand", {
    configurable: true,
    value: execCommand,
  });

  return execCommand;
};

describe(copyFigmaPage, () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, "execCommand");
  });

  it("copies with every layer of the page selected", () => {
    // GIVEN a Figma page with two layers and one of them selected
    const page = stubFigma(["frame", "text"], ["text"]);
    let selectedWhileCopying: readonly unknown[] = [];
    stubCopy(true, () => {
      selectedWhileCopying = page.selection;
    });

    // WHEN copying the page
    const copied = copyFigmaPage();

    // THEN Figma's copy ran with both layers selected
    expect({ copied, selectedWhileCopying }).toStrictEqual({
      copied: "copied",
      selectedWhileCopying: ["frame", "text"],
    });
  });

  it("puts the selection back after the copy", () => {
    // GIVEN a Figma page with one of its layers selected
    const page = stubFigma(["frame", "text"], ["text"]);
    stubCopy(true);

    // WHEN copying the page
    copyFigmaPage();

    // THEN the same layer is selected again
    expect(page.selection).toStrictEqual(["text"]);
  });

  it("says when the browser refused the copy", () => {
    // GIVEN a Figma page and a browser that refuses to copy
    stubFigma(["frame"], []);
    stubCopy(false);

    // WHEN copying the page
    const copied = copyFigmaPage();

    // THEN it was refused
    expect(copied).toBe("refused");
  });

  it("says when the page has no layers", () => {
    // GIVEN an empty Figma page
    stubFigma([], []);
    const copy = stubCopy(true);

    // WHEN copying the page
    const copied = copyFigmaPage();

    // THEN nothing was copied
    expect({ copied, ran: copy.mock.calls.length }).toStrictEqual({
      copied: "empty",
      ran: 0,
    });
  });

  it("says when Figma gave its page no API", () => {
    // GIVEN a page without Figma's `figma` global
    const copy = stubCopy(true);

    // WHEN copying the page
    const copied = copyFigmaPage();

    // THEN nothing was copied
    expect({ copied, ran: copy.mock.calls.length }).toStrictEqual({
      copied: "no-api",
      ran: 0,
    });
  });
});

describe(isFigmaCopy, () => {
  it("takes the outcomes and nothing else", () => {
    // GIVEN an outcome, an unknown word and a missing answer
    const answers = ["copied", "pasted", undefined];

    // WHEN checking each
    const checked = answers.map(isFigmaCopy);

    // THEN only the outcome passes
    expect(checked).toStrictEqual([true, false, false]);
  });
});
