// @vitest-environment happy-dom
import { describe, expect, it } from "@effect/vitest";

import { stagedMarkup } from "@/src/site/srcdoc";

const URL_AT = "https://example.com/docs/intro?tab=1";

describe(stagedMarkup, () => {
  it("puts the page's address first in its head", () => {
    // GIVEN a page with a head
    const html =
      '<!doctype html><html lang="pt"><head><title>Intro</title></head><body>Hi</body></html>';

    // WHEN making it ready for the stage
    const markup = stagedMarkup(html, URL_AT);

    // THEN a base with the page's address opens the head
    expect(markup).toBe(
      '<!doctype html><html lang="pt"><head><base href="https://example.com/docs/intro?tab=1"><title>Intro</title></head><body>Hi</body></html>'
    );
  });

  it("keeps a base the page has, resolved against its address", () => {
    // GIVEN a page whose own base is relative
    const html =
      '<!doctype html><html><head><base href="../guide/"></head><body></body></html>';

    // WHEN making it ready for the stage
    const markup = stagedMarkup(html, URL_AT);

    // THEN the added base points where the page's own did
    expect(markup).toContain('<head><base href="https://example.com/guide/">');
  });

  it("puts the base after the doctype when the page has no head tag", () => {
    // GIVEN a page that leaves out its head tag
    const html = "<!DOCTYPE html><title>Bare</title><p>Hi</p>";

    // WHEN making it ready for the stage
    const markup = stagedMarkup(html, URL_AT);

    // THEN the base follows the doctype, so the page stays in standards mode
    expect(markup).toBe(
      '<!DOCTYPE html><base href="https://example.com/docs/intro?tab=1"><title>Bare</title><p>Hi</p>'
    );
  });

  it("doesn't take a header for the head", () => {
    // GIVEN a page with a header but no head tag
    const html = "<!doctype html><header>Top</header>";

    // WHEN making it ready for the stage
    const markup = stagedMarkup(html, URL_AT);

    // THEN the base goes after the doctype, not into the header
    expect(markup).toBe(
      '<!doctype html><base href="https://example.com/docs/intro?tab=1"><header>Top</header>'
    );
  });

  it("escapes the address for the attribute", () => {
    // GIVEN an address with several query parameters
    const url = "https://example.com/blog?page=2&sort=new";

    // WHEN making a page from it ready for the stage
    const markup = stagedMarkup("<head></head>", url);

    // THEN the ampersand is escaped
    expect(markup).toBe(
      '<head><base href="https://example.com/blog?page=2&amp;sort=new"></head>'
    );
  });
});
