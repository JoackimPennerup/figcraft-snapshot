# Security

FigCraft Snapshot reads the pages you pick from, so a security bug in it can expose what's on them. Thanks for reporting one privately.

## Supported versions

Only the latest release gets security fixes.

## Reporting a vulnerability

Don't open a public issue. Report it privately through GitHub instead: [Report a vulnerability](https://github.com/joaosantos99/figcraft-snapshot/security/advisories/new).

Include:

- what an attacker can do, and what they need first (a page you visit, an iframe, a file)
- the steps or a page that reproduces it
- the browser, its version and the extension version

You'll get a reply within a week. Once there's a fix, it ships in a release and the advisory is published, crediting you unless you'd rather not be named.

## What counts

The extension does nothing until you click its toolbar icon or press Alt+Shift+S. It puts what you pick on your clipboard and sends nothing to any server: the only network requests it makes are for the page's own images, without cookies. Anything that breaks those promises is a vulnerability, for example:

- a page reading what the extension captured from another site's iframe
- a page starting a capture or writing to the clipboard without you picking anything
- the extension running on a page you didn't open the picker on
- a crafted page, SVG or image that makes the extension run code
- the optional `<all_urls>` permission being used for anything besides reading iframes inside what you picked

These aren't security issues, so open a normal issue for them:

- an element pasting wrong or missing, including the [known limits](AGENTS.md#known-limits)
- bugs in FigCraft itself: report those to [FigCraft](https://github.com/storytold/figcraft)
- attacks that need a malicious extension or a compromised browser already in place
