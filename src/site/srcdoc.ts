const HEAD = /<head(?=[\s>])[^>]*>/iu;

const DOCTYPE = /^\s*<!doctype[^>]*>/iu;

const attribute = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

/**
 * A page's markup made ready to show as an iframe's `srcdoc`, which has no address of its own:
 * a `<base>` first in its head, so its links, styles, scripts and images resolve where they would
 * at `url`. A `<base>` the page has keeps its meaning, resolved against `url`.
 *
 * @param html - The page's markup, as served.
 * @param url - The address it was served from, after redirects.
 * @returns The markup to show.
 */
export const stagedMarkup = (html: string, url: string) => {
  const own = new DOMParser()
    .parseFromString(html, "text/html")
    .querySelector("base[href]")
    ?.getAttribute("href");

  const href = URL.parse(own ?? "", url)?.href ?? url;
  const base = `<base href="${attribute(href)}">`;
  const at = HEAD.exec(html) ?? DOCTYPE.exec(html);
  const cut = at ? at.index + at[0].length : 0;

  return `${html.slice(0, cut)}${base}${html.slice(cut)}`;
};
