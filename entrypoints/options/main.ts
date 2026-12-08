import { Effect } from "effect";

import { AGENT_ACCESS } from "@/src/agent/access";
import { isAgentStatus } from "@/src/agent/messages";
import type { AgentStatusMessage } from "@/src/agent/messages";

const SETTLE_MS = 600;

const access = document.querySelector<HTMLInputElement>("#access");
const status = document.querySelector<HTMLElement>("#status");
const install = document.querySelector<HTMLElement>("#install");

const show = (text: string, kind: "connected" | "error" | "off") => {
  if (status) {
    status.textContent = text;
    status.className = kind;
  }
};

const refresh = async () => {
  const on = await browser.permissions.contains(AGENT_ACCESS);

  if (access) {
    access.checked = on;
  }

  if (!on) {
    show("Off", "off");

    return;
  }

  const ask: AgentStatusMessage = { type: "agent-status" };
  const answer: unknown = await browser.runtime.sendMessage(ask);

  if (!isAgentStatus(answer)) {
    show("Couldn't reach the extension's background", "error");
  } else if (answer.connected) {
    show("Connected: agents can capture pages", "connected");
  } else {
    show(
      `Not connected: ${answer.error ?? "unknown reason"}. Install the agent (step 1), then reopen this page.`,
      "error"
    );
  }
};

const settled = async () => {
  await Effect.runPromise(Effect.sleep(SETTLE_MS));
  await refresh();
};

const toggle = async (on: boolean) => {
  await (on
    ? browser.permissions.request(AGENT_ACCESS)
    : browser.permissions.remove({ permissions: ["nativeMessaging"] }));
  await settled();
};

const supported =
  "connectNative" in browser.runtime && import.meta.env.BROWSER !== "safari";

if (supported) {
  if (install) {
    install.textContent =
      import.meta.env.BROWSER === "firefox"
        ? "bun run agent:install"
        : `bun run agent:install -- --chrome-extension-id ${browser.runtime.id}`;
  }

  access?.addEventListener("change", () => {
    toggle(access.checked).catch(reportError);
  });

  settled().catch(reportError);
} else {
  document.querySelector("#agents")?.setAttribute("hidden", "");
  document.querySelector("#unsupported")?.removeAttribute("hidden");
}
