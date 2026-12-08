import { isKey } from "@/src/picker/messages";
import type { BarMessage, Hint, Part, Tone } from "@/src/picker/messages";

const SVG = "http://www.w3.org/2000/svg";

const MAX_DETAILS = 4;

const GLYPHS = {
  done: "M4.5 8.5 7 11l4.5-6",
  warn: "M8 4.5v4.25M8 11.25v.25",
  error: "m5.5 5.5 5 5m0-5-5 5",
} as const satisfies Record<Exclude<Tone, "busy">, string>;

const element = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string
) => {
  const el = document.createElement(tag);

  if (className !== undefined) {
    el.className = className;
  }

  return el;
};

const keyCap = (name: string) => {
  const kbd = element("kbd");
  kbd.textContent = name;

  return kbd;
};

const icon = (tone: Tone) => {
  const span = element("span", "icon");

  if (tone === "busy") {
    return span;
  }

  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", GLYPHS[tone]);
  svg.append(path);
  span.append(svg);

  return span;
};

const lead = (parts: readonly Part[]) => {
  const span = element("span", "lead");
  span.append(...parts.map((part) => (isKey(part) ? keyCap(part.key) : part)));

  return span;
};

const hintNode = ({ keys, label }: Hint) => {
  const span = element("span", "hint");
  const caps = element("span", "keys");
  caps.append(...keys.map(keyCap));
  span.append(caps, label);

  return span;
};

const detailList = (details: readonly string[]) => {
  const list = element("ul", "details");

  const shown =
    details.length > MAX_DETAILS
      ? [
          ...details.slice(0, MAX_DETAILS - 1),
          `and ${details.length - MAX_DETAILS + 1} more`,
        ]
      : details;

  for (const detail of shown) {
    const item = element("li");
    item.textContent = detail;
    list.append(item);
  }

  return list;
};

const progressBar = (progress: number, from: string | undefined) => {
  const track = element("span", "progress");
  const fill = element("span");
  const to = `scaleX(${Math.min(1, Math.max(0, progress))})`;
  fill.style.transform = from ?? to;
  track.append(fill);

  if (from !== undefined && from !== to) {
    requestAnimationFrame(() => {
      fill.style.transform = to;
    });
  }

  return track;
};

/**
 * Show `message` in the picker's bar, in place of what it showed: its icon for the tone, the line
 * with its keys drawn as key caps, the shortcuts that answer it, the details under it and how far
 * along the work is.
 *
 * @param bar - The bar.
 * @param message - What to show.
 */
export const renderBar = (
  bar: HTMLElement,
  { tone, parts, hints = [], details = [], progress }: BarMessage
) => {
  const body = element("div", "body");
  const line = element("p", "line");
  line.append(lead(parts), ...hints.map(hintNode));
  body.append(line);

  if (details.length > 0) {
    body.append(detailList(details));
  }

  const shown = bar.querySelector<HTMLElement>(".progress > span");

  bar.replaceChildren(
    ...(tone === undefined ? [] : [icon(tone)]),
    body,
    ...(progress === undefined
      ? []
      : [progressBar(progress, shown?.style.transform)])
  );

  if (tone === undefined) {
    delete bar.dataset.tone;
  } else {
    bar.dataset.tone = tone;
  }
};
