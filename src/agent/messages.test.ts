import { describe, expect, it } from "@effect/vitest";

import {
  isAgentCaptureMessage,
  isAgentStatus,
  isAgentStatusMessage,
} from "@/src/agent/messages";

describe(isAgentCaptureMessage, () => {
  it("takes a capture handed to the page, not a malformed one", () => {
    // GIVEN a good message, and one whose call lacks its selector
    const messages = [
      { type: "agent-capture", call: { tool: "capture" } },
      { type: "agent-capture", call: { tool: "capture_canvas" } },
    ];

    // WHEN checking each
    const checked = messages.map(isAgentCaptureMessage);

    // THEN only the good one passes
    expect(checked).toStrictEqual([true, false]);
  });
});

describe(isAgentStatusMessage, () => {
  it("takes the status ask only", () => {
    // GIVEN the status ask and a capture
    const messages = [{ type: "agent-status" }, { type: "agent-capture" }];

    // WHEN checking each
    const checked = messages.map(isAgentStatusMessage);

    // THEN only the ask passes
    expect(checked).toStrictEqual([true, false]);
  });
});

describe(isAgentStatus, () => {
  it("needs whether it is connected", () => {
    // GIVEN a status and an empty answer
    const answers = [{ connected: false, error: "not found" }, {}];

    // WHEN checking each
    const checked = answers.map(isAgentStatus);

    // THEN only the status passes
    expect(checked).toStrictEqual([true, false]);
  });
});
