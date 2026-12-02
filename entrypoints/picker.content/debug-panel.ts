import type { ContentScriptContext } from "wxt/utils/content-script-context";
import { createShadowRootUi } from "wxt/utils/content-script-ui/shadow-root";

import { debugLog } from "@/src/debug/debug";
import { browserOf, debugReport } from "@/src/debug/log";
import type { DebugEntry } from "@/src/debug/log";
import { canReadFrames } from "@/src/frames/read";
import { otherSiteFrames, sameSiteFrames } from "@/src/picker/frames";

import css from "@/entrypoints/picker.content/debug.css?inline";

type Environment = (readonly [string, string])[];

const element = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  text = ""
) => {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;

  return el;
};

const staticEnvironment = () => {
  const manifest = browser.runtime.getManifest();
  const sameSite = sameSiteFrames(window);

  return [
    ["browser", browserOf(navigator.userAgent)],
    [
      "extension",
      `${manifest.version} · ${import.meta.env.BROWSER} mv${String(import.meta.env.MANIFEST_VERSION)}`,
    ],
    ["page", `${location.origin}${location.pathname}`],
    [
      "iframes",
      `${String(sameSite.length)} same site, ${String(otherSiteFrames([window, ...sameSite]).length)} other sites`,
    ],
    ["clipboard", "clipboard" in navigator ? "async API" : "none"],
    [
      "compression",
      "CompressionStream" in globalThis ? "CompressionStream" : "none",
    ],
    ["user agent", navigator.userAgent],
  ] satisfies Environment;
};

const entryNode = ({ at, level, label, detail }: DebugEntry) => {
  const row = element("div", `entry ${level}`);
  row.append(element("span", "at", `+${String(at)} ms`));
  row.append(element("span", "label", label));

  if (detail !== undefined) {
    row.append(element("span", "detail", detail));
  }

  return row;
};

/**
 * The debug panel of a debug build: the browser, the page and what the extension may read on it,
 * then each step of the copy, timed from the pick, with what was left out and why anything
 * failed. It ignores the pointer while the picker is open, so it can't be hovered or picked, and
 * the capture skips it like the picker's overlay.
 *
 * @param ctx - The content script's context, which owns the panel.
 * @returns `live`, which lets the pointer reach the panel once the picker is done.
 */
export const mountDebugPanel = async (ctx: ContentScriptContext) => {
  const panel = element("div", "panel");
  const head = element("div", "head");
  const copy = element("button", "", "Copy report");
  const close = element("button", "", "×");
  head.append(element("span", "", "FigCraft Snapshot · debug"), copy, close);
  const env = element("dl", "env");
  const log = element("div", "log");
  const body = element("div", "body");
  body.append(env, log);
  panel.append(head, body);

  const environment: Environment = staticEnvironment();

  const ui = await createShadowRootUi(ctx, {
    name: "figcraft-snapshot-debug",
    mode: "closed",
    position: "inline",
    anchor: document.documentElement,
    css,
    onMount: (container) => {
      container.append(panel);
    },
  });

  ui.mount();

  const renderEnvironment = () => {
    env.replaceChildren(
      ...environment.flatMap(([label, value]) => [
        element("dt", "", label),
        element("dd", "", value),
      ])
    );
  };

  const renderLog = () => {
    const entries = debugLog.entries();
    log.replaceChildren(
      ...(entries.length === 0
        ? [element("div", "empty", "Pick something to see its copy here.")]
        : entries.map(entryNode))
    );
    body.scrollTop = body.scrollHeight;
  };

  renderEnvironment();
  renderLog();
  ctx.onInvalidated(debugLog.subscribe(renderLog));

  const addFrameAccess = async () => {
    const allowed = await canReadFrames();
    environment.splice(1, 0, [
      "other sites",
      allowed ? "may read their iframes" : "may not read their iframes",
    ]);
    renderEnvironment();
  };

  const copyReport = async () => {
    try {
      await navigator.clipboard.writeText(
        debugReport(environment, debugLog.entries())
      );
      copy.textContent = "Copied";
    } catch {
      copy.textContent = "Copy failed";
    }
  };

  addFrameAccess().catch(reportError);

  copy.addEventListener("click", () => {
    copyReport().catch(reportError);
  });

  close.addEventListener("click", () => {
    ui.remove();
  });

  return {
    live: () => {
      panel.classList.add("live");
    },
  };
};
