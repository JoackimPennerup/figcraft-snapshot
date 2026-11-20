import type { ContentScriptContext } from "wxt/utils/content-script-context";

import { openPicker } from "@/entrypoints/picker.content/picker";
import { describeElement } from "@/src/picker/target";

const OPEN: unique symbol = Symbol.for("figcraft-snapshot.picker-open");

/** Every injection runs in the same isolated world, so they share this flag. */
type Scope = typeof globalThis & { [OPEN]?: boolean };

const pickAndCapture = async (ctx: ContentScriptContext, scope: Scope) => {
  scope[OPEN] = true;
  const picked = await openPicker(ctx);
  scope[OPEN] = false;
  if (picked) {
    // Capture goes here: serialise the element and write it to the clipboard.
    const { element } = picked;
    picked.notify(
      `Picked ${describeElement(element, element.getBoundingClientRect())}`
    );
  }
};

// Injected by the background on the action click or the shortcut, never on page load.
export default defineContentScript({
  registration: "runtime",
  main(ctx) {
    const scope = globalThis as Scope;
    // Injecting again while the picker is open closes it: creating this context already
    // invalidated the previous one, which took its overlay and listeners down.
    if (scope[OPEN] === true) {
      scope[OPEN] = false;
      return;
    }
    // Not awaited: `executeScript` waits for what `main` returns, and the picker stays open until
    // the user picks.
    pickAndCapture(ctx, scope).catch(reportError);
  },
});
