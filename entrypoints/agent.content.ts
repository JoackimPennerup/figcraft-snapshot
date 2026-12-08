import { captureForAgent } from "@/src/agent/capture";
import { isAgentCaptureMessage } from "@/src/agent/messages";
import type { AgentFig, CaptureCall } from "@/src/agent/protocol";

const respond = async (
  call: CaptureCall,
  sendResponse: (answer: AgentFig | { readonly error: string }) => void
) => {
  try {
    sendResponse(await captureForAgent(call));
  } catch (error) {
    sendResponse({
      error: error instanceof Error ? error.message : String(error),
    });
  }
};

const LISTENING: unique symbol = Symbol.for("figcraft-snapshot.agent");

type Scope = typeof globalThis & { [LISTENING]?: boolean };

/**
 * Runs agents' captures in this page, injected by the background when an agent asks for one,
 * never on page load. Each capture comes as a message from the background, answered with the
 * `.fig` file or why it failed. Injected again into the same page, it doesn't listen twice.
 */
export default defineContentScript({
  registration: "runtime",
  main() {
    // SAFETY: Scope only adds an optional flag to globalThis, which nothing but this script sets.
    const scope = globalThis as Scope;

    if (scope[LISTENING] === true) {
      return;
    }

    scope[LISTENING] = true;

    // WARNING: return true, or Chrome closes the channel before `sendResponse` answers.
    browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!isAgentCaptureMessage(message)) {
        // oxlint-disable-next-line typescript/strict-void-return
        return false;
      }

      respond(message.call, sendResponse).catch(() => null);

      // oxlint-disable-next-line typescript/strict-void-return
      return true;
    });
  },
});
