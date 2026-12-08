import { describe, expect, it } from "@effect/vitest";

import {
  isAgentFig,
  isAgentReply,
  isAgentRequest,
  isCaptureCall,
} from "@/src/agent/protocol";

describe(isAgentRequest, () => {
  it("takes well-formed calls and refuses the rest", () => {
    // GIVEN good calls, and calls with a missing id, a bad field or an unknown tool
    const requests = [
      { id: 1, tool: "list_tabs" },
      { id: 2, tool: "capture", tab: 4, selector: "main" },
      { id: 3, tool: "capture_canvas", url: "https://a.b/", selector: "#f" },
      { tool: "list_tabs" },
      { id: 4, tool: "capture", tab: "4" },
      { id: 5, tool: "capture_canvas" },
      { id: 6, tool: "delete_everything" },
    ];

    // WHEN checking each
    const checked = requests.map(isAgentRequest);

    // THEN only the first three pass
    expect(checked).toStrictEqual([
      true,
      true,
      true,
      false,
      false,
      false,
      false,
    ]);
  });
});

describe(isCaptureCall, () => {
  it("takes captures but not the tab list", () => {
    // GIVEN a capture and the tab list
    const calls = [{ tool: "capture_site" }, { tool: "list_tabs" }];

    // WHEN checking each
    const checked = calls.map(isCaptureCall);

    // THEN only the capture passes
    expect(checked).toStrictEqual([true, false]);
  });
});

describe(isAgentReply, () => {
  it("takes results and errors under an id", () => {
    // GIVEN a result, an error, and a reply without an id
    const replies = [
      { id: 1, ok: true, result: { tabs: [] } },
      { id: 2, ok: false, error: "no" },
      { ok: true, result: {} },
    ];

    // WHEN checking each
    const checked = replies.map(isAgentReply);

    // THEN the first two pass
    expect(checked).toStrictEqual([true, true, false]);
  });
});

describe(isAgentFig, () => {
  it("needs the file, its name, warnings and count", () => {
    // GIVEN a whole answer and one without warnings
    const answers = [
      { fig: "AA==", name: "Home", warnings: [], count: 1 },
      { fig: "AA==", name: "Home", count: 1 },
    ];

    // WHEN checking each
    const checked = answers.map(isAgentFig);

    // THEN only the whole one passes
    expect(checked).toStrictEqual([true, false]);
  });
});
