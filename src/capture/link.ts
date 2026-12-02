const LINK_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);

/**
 * The address of the link a node sits in: the nearest `<a href>` around it, resolved against its
 * document's base. Links that lead nowhere a design can point to (`#`, `javascript:`) are `null`.
 *
 * @param node - A text node, or an element.
 * @returns The absolute URL, or `null` when the node isn't in a link.
 */
export const linkOf = (node: Node) => {
  const href = node.parentElement
    ?.closest("a[href]")
    ?.getAttribute("href")
    ?.trim();

  if (href === undefined || href === "" || href === "#") {
    return null;
  }

  try {
    const url = new URL(href, node.ownerDocument?.baseURI);

    return LINK_PROTOCOLS.has(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
};
