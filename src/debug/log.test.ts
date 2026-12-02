import { describe, expect, it } from "@effect/vitest";

import {
  browserOf,
  createDebugLog,
  debugReport,
  describeError,
  formatBytes,
} from "@/src/debug/log";

describe(createDebugLog, () => {
  it("times lines from the last restart", () => {
    // GIVEN a clock at 1000 ms when the log restarts
    let time = 0;
    const log = createDebugLog(() => time);
    time = 1000;
    log.restart();

    // WHEN a step is logged at 1250 ms
    time = 1250;
    log.add("step", "built", "12 KB");

    // THEN it is 250 ms after the restart
    expect(log.entries()).toStrictEqual([
      { at: 250, level: "step", label: "built", detail: "12 KB" },
    ]);
  });

  it("forgets earlier lines on restart", () => {
    // GIVEN a log with a line
    const log = createDebugLog(() => 0);
    log.add("step", "picked");

    // WHEN it restarts
    log.restart();

    // THEN it is empty
    expect(log.entries()).toStrictEqual([]);
  });

  it("tells listeners of each line", () => {
    // GIVEN a listener
    const log = createDebugLog(() => 0);
    let calls = 0;
    log.subscribe(() => {
      calls += 1;
    });

    // WHEN two lines are logged
    log.add("step", "one");
    log.add("warn", "two");

    // THEN it heard of both
    expect(calls).toBe(2);
  });
});

describe(describeError, () => {
  it("puts the name and message before a stack that lacks them", () => {
    // GIVEN an error whose stack is only frames, as Safari's are
    const error = new TypeError("Invalid type should be ArrayBuffer");
    error.stack = "deflateRaw@picker.js:1:2";

    // WHEN describing it
    const text = describeError(error);

    // THEN the message comes first, then the stack
    expect(text).toBe(
      "TypeError: Invalid type should be ArrayBuffer\ndeflateRaw@picker.js:1:2"
    );
  });

  it("keeps a stack that already starts with the message", () => {
    // GIVEN an error whose stack starts with its message, as Chrome's do
    const error = new Error("boom");
    error.stack = "Error: boom\n    at copy (picker.js:1:2)";

    // WHEN describing it
    const text = describeError(error);

    // THEN it is the stack alone
    expect(text).toBe("Error: boom\n    at copy (picker.js:1:2)");
  });
});

describe(formatBytes, () => {
  it("shows megabytes with two decimals", () => {
    // GIVEN two and a half megabytes
    const bytes = 2.5 * 1024 * 1024;

    // WHEN formatting them
    const text = formatBytes(bytes);

    // THEN they read as MB
    expect(text).toBe("2.50 MB");
  });
});

describe(browserOf, () => {
  it("names Safari by its version, not its WebKit build", () => {
    // GIVEN Safari 26.6's user agent
    const userAgent =
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6 Safari/605.1.15";

    // WHEN naming the browser
    const name = browserOf(userAgent);

    // THEN it is Safari 26.6
    expect(name).toBe("Safari 26.6");
  });

  it("names Chrome though its user agent also says Safari", () => {
    // GIVEN Chrome's user agent
    const userAgent =
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36";

    // WHEN naming the browser
    const name = browserOf(userAgent);

    // THEN it is Chrome 142
    expect(name).toBe("Chrome 142");
  });
});

describe(debugReport, () => {
  it("lists the environment, then each line with its time and detail indented", () => {
    // GIVEN an environment line, a step and a warning with detail
    const environment = [["browser", "Safari 26.6"]] as const;

    const entries = [
      { at: 0, level: "step", label: "picked" },
      { at: 40, level: "warn", label: "stored", detail: "refused\nat a" },
    ] as const;

    // WHEN writing the report
    const report = debugReport(environment, entries);

    // THEN it reads line by line
    expect(report).toBe(
      [
        "browser: Safari 26.6",
        "",
        "  +0 ms  picked",
        "! +40 ms  stored",
        "      refused",
        "      at a",
      ].join("\n")
    );
  });
});
