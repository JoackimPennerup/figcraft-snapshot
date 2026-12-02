/** How bad a debug log line is: a step taken, something left out or worked around, a failure. */
export type DebugLevel = "step" | "warn" | "error";

/** One line of the debug log, `at` milliseconds after the pick it belongs to. */
export interface DebugEntry {
  readonly at: number;
  readonly level: DebugLevel;
  readonly label: string;
  readonly detail?: string;
}

/**
 * A debug log: lines timed from its last restart, and listeners told of each change.
 *
 * @param now - The clock, in milliseconds.
 * @returns The log.
 */
export const createDebugLog = (now: () => number = () => performance.now()) => {
  let origin = now();
  const entries: DebugEntry[] = [];
  const listeners = new Set<() => void>();

  const changed = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  return {
    entries: () => [...entries],
    restart: () => {
      origin = now();
      entries.length = 0;
      changed();
    },
    add: (level: DebugLevel, label: string, detail?: string) => {
      entries.push({
        at: Math.round(now() - origin),
        level,
        label,
        ...(detail !== undefined && { detail }),
      });
      changed();
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
};

/**
 * `cause` as text for the debug log: its name and message, then its stack when it has one that
 * doesn't already start with them (Chrome's does, Safari's doesn't).
 *
 * @param cause - Anything thrown.
 * @returns The text.
 */
export const describeError = (cause: unknown) => {
  if (!(cause instanceof Error)) {
    return String(cause);
  }

  const head = `${cause.name}: ${cause.message}`;
  const stack = cause.stack ?? "";

  if (stack === "") {
    return head;
  }

  return stack.startsWith(head) ? stack : `${head}\n${stack}`;
};

/**
 * A byte count as the debug log shows it.
 *
 * @param bytes - The count.
 * @returns `512 B`, `12.3 KB` or `4.56 MB`.
 */
export const formatBytes = (bytes: number) => {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  return bytes < 1024 * 1024
    ? `${(bytes / 1024).toFixed(1)} KB`
    : `${(bytes / 1024 / 1024).toFixed(2)} MB`;
};

const BROWSERS = [
  ["Firefox", /Firefox\/(?<version>[\d.]+)/u],
  ["Edge", /Edg\/(?<version>\d+)/u],
  ["Chrome", /Chrome\/(?<version>\d+)/u],
  ["Safari", /Version\/(?<version>[\d.]+).*Safari\//u],
] as const;

/**
 * The browser and its version, from a user agent string.
 *
 * @param userAgent - The browser's `navigator.userAgent`.
 * @returns `Safari 26.6`, `Chrome 142`, `Firefox 145`, or the user agent when none matches.
 */
export const browserOf = (userAgent: string) => {
  for (const [name, pattern] of BROWSERS) {
    const version = pattern.exec(userAgent)?.groups?.version;

    if (version !== undefined) {
      return `${name} ${version}`;
    }
  }

  return userAgent;
};

const MARKS = { step: " ", warn: "!", error: "✗" } satisfies Record<
  DebugLevel,
  string
>;

/**
 * The debug panel's contents as plain text, to paste into a bug report.
 *
 * @param environment - Label and value pairs about the browser and page.
 * @param entries - The log.
 * @returns The report.
 */
export const debugReport = (
  environment: readonly (readonly [string, string])[],
  entries: readonly DebugEntry[]
) =>
  [
    ...environment.map(([label, value]) => `${label}: ${value}`),
    "",
    ...entries.map(({ at, level, label, detail }) => {
      const line = `${MARKS[level]} +${at} ms  ${label}`;

      return detail === undefined
        ? line
        : `${line}\n${detail.replaceAll(/^/gmu, "      ")}`;
    }),
  ].join("\n");
