import type { AgentCaptureMessage } from "@/src/agent/messages";
import { isAgentError, isAgentFig } from "@/src/agent/protocol";
import type {
  AgentReply,
  AgentRequest,
  AgentTab,
  CaptureCall,
  TabTarget,
} from "@/src/agent/protocol";

const LOAD_MS = 60_000;

const WEB = new Set(["http:", "https:"]);

const loaded = async (tabId: number) => {
  const { promise, resolve, reject } = Promise.withResolvers<undefined>();

  const listener = (id: number, info: { status?: string }) => {
    if (id === tabId && info.status === "complete") {
      resolve(undefined);
    }
  };

  const timer = setTimeout(() => {
    reject(new Error(`the page took more than ${LOAD_MS / 1000} s to load`));
  }, LOAD_MS);

  browser.tabs.onUpdated.addListener(listener);

  try {
    const tab = await browser.tabs.get(tabId);

    if (tab.status === "complete") {
      resolve(undefined);
    }

    await promise;
  } finally {
    clearTimeout(timer);
    browser.tabs.onUpdated.removeListener(listener);
  }
};

const webUrl = (url: string) => {
  const parsed = URL.parse(url);

  if (parsed === null || !WEB.has(parsed.protocol)) {
    throw new Error(`only http and https pages can be opened: ${url}`);
  }

  return parsed.href;
};

const inTab = async <T>(
  { tab, url }: TabTarget,
  run: (tabId: number) => Promise<T>
) => {
  if (tab !== undefined && url !== undefined) {
    throw new Error("pass a tab or a url, not both");
  }

  if (url !== undefined) {
    const opened = await browser.tabs.create({
      url: webUrl(url),
      active: false,
    });

    if (opened.id === undefined) {
      throw new Error("the browser didn't open the page");
    }

    try {
      await loaded(opened.id);

      return await run(opened.id);
    } finally {
      await browser.tabs.remove(opened.id).catch(() => null);
    }
  }

  if (tab !== undefined) {
    return await run(tab);
  }

  const [active] = await browser.tabs.query({
    active: true,
    lastFocusedWindow: true,
  });

  if (active?.id === undefined) {
    throw new Error("there is no active tab");
  }

  return await run(active.id);
};

const captureIn = async (tabId: number, call: CaptureCall) => {
  await browser.scripting.executeScript({
    target: { tabId },
    files: ["/content-scripts/agent.js"],
  });

  const message: AgentCaptureMessage = { type: "agent-capture", call };

  const answer: unknown = await browser.tabs.sendMessage(tabId, message, {
    frameId: 0,
  });

  if (isAgentFig(answer)) {
    return answer;
  }

  throw new Error(
    isAgentError(answer) ? answer.error : "the page gave no answer"
  );
};

const listTabs = async () => {
  const tabs = await browser.tabs.query({});

  return {
    tabs: tabs.flatMap((tab) =>
      tab.id === undefined
        ? []
        : [
            {
              id: tab.id,
              title: tab.title ?? "",
              url: tab.url ?? "",
              active: tab.active,
              windowId: tab.windowId,
            } satisfies AgentTab,
          ]
    ),
  };
};

const run = async (request: AgentRequest) =>
  request.tool === "list_tabs"
    ? await listTabs()
    : await inTab(request, async (tabId) => await captureIn(tabId, request));

/**
 * Answer an agent's call in the background: list the tabs, or run a capture in a tab through the
 * agent script, injected there for it. A capture of a `url` opens it in a new background tab,
 * waits for it to load and closes it after. Only web pages are opened.
 *
 * @param request - The call, from the host.
 * @returns Its result, or why it failed, under its id.
 */
export const answerAgent = async (request: AgentRequest) => {
  try {
    const result = await run(request);

    return { id: request.id, ok: true, result } satisfies AgentReply;
  } catch (error) {
    return {
      id: request.id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    } satisfies AgentReply;
  }
};
