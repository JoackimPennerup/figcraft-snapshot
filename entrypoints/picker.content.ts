// Injected by the background on the action click or the shortcut, never on page load.
export default defineContentScript({
  registration: "runtime",
  main() {
    // The element picker (hover highlight, ↑↓ to walk parents and children, ↵ to capture) goes here.
  },
});
