import { createDebugLog, describeError } from "@/src/debug/log";

/**
 * Whether this is a debug build (`WXT_DEBUG=1`, as `bun run build:debug` sets), which shows the
 * debug panel. Store builds have it `false`, so the bundler drops the panel and the logging.
 */
export const DEBUG = import.meta.env.WXT_DEBUG === "1";

/** The picker's debug log, which the debug panel shows. Empty outside debug builds. */
export const debugLog = createDebugLog();

/**
 * Start the log over, timing what follows from now: a new pick.
 */
export const debugRestart = () => {
  if (DEBUG) {
    debugLog.restart();
  }
};

/**
 * Log a step of the copy.
 *
 * @param label - What happened.
 * @param detail - More about it.
 */
export const debugStep = (label: string, detail?: string) => {
  if (DEBUG) {
    debugLog.add("step", label, detail);
  }
};

/**
 * Log something left out or worked around.
 *
 * @param label - What happened.
 * @param detail - More about it.
 */
export const debugWarn = (label: string, detail?: string) => {
  if (DEBUG) {
    debugLog.add("warn", label, detail);
  }
};

/**
 * Log a failure, with the error's stack.
 *
 * @param label - What failed.
 * @param cause - What was thrown.
 */
export const debugError = (label: string, cause: unknown) => {
  if (DEBUG) {
    debugLog.add("error", label, describeError(cause));
  }
};
