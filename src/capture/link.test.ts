// @vitest-environment happy-dom

import { describe, expect, it } from "@effect/vitest";

import { linkOf } from "@/src/capture/link";

const textIn = (html: string) => {
  document.body.innerHTML = html;
  const found = document.body.querySelector("[data-text]");

  if (found?.firstChild === null || found?.firstChild === undefined) {
    throw new Error("no text in the fixture");
  }

  return found.firstChild;
};

describe(linkOf, () => {
  it("resolves the link a text sits in against the page", () => {
    // GIVEN text in a span inside a relative link
    const text = textIn(
      '<a href="/pricing"><span data-text>Pricing</span></a>'
    );

    // WHEN reading its link
    const link = linkOf(text);

    // THEN it is the absolute address
    expect(link).toBe(new URL("/pricing", document.baseURI).href);
  });

  it("is null outside a link", () => {
    // GIVEN text in a plain paragraph
    const text = textIn("<p data-text>Hello</p>");

    // WHEN reading its link
    // THEN there is none
    expect(linkOf(text)).toBeNull();
  });

  it("leaves out links that lead nowhere a design can point to", () => {
    // GIVEN a script link and an empty fragment
    const links = [
      textIn('<a href="javascript:void(0)" data-text>Open</a>'),
      textIn('<a href="#" data-text>Top</a>'),
    ].map(linkOf);

    // WHEN reading their links
    // THEN there are none
    expect(links).toStrictEqual([null, null]);
  });

  it("keeps mail links", () => {
    // GIVEN a mail link
    const text = textIn('<a href="mailto:hi@example.com" data-text>Mail</a>');

    // WHEN reading its link
    // THEN it is kept
    expect(linkOf(text)).toBe("mailto:hi@example.com");
  });
});
