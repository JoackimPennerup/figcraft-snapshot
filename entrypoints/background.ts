import { Effect } from "effect";

// Scripting fails on pages extensions can't touch (chrome://, the web store): nothing to pick there.
const injectPicker = (tabId: number | undefined) =>
  tabId === undefined
    ? Effect.void
    : Effect.tryPromise(
        async () =>
          await browser.scripting.executeScript({
            target: { tabId },
            files: ["/content-scripts/picker.js"],
          })
      ).pipe(Effect.ignore);

export default defineBackground(() => {
  browser.action.onClicked.addListener((tab) => {
    Effect.runFork(injectPicker(tab.id));
  });
  browser.commands.onCommand.addListener((command, tab) => {
    if (command === "toggle-picker") {
      Effect.runFork(injectPicker(tab?.id));
    }
  });
});
