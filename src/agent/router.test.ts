import { describe, expect, it } from "@effect/vitest";

import type { AgentReply, AgentRequest } from "@/src/agent/protocol";
import { createRouter } from "@/src/agent/router";

const server = () => {
  const replies: AgentReply[] = [];

  return {
    replies,
    send: (reply: AgentReply) => {
      replies.push(reply);
    },
  };
};

const tabsReply = (id: number) =>
  ({ id, ok: true, result: { tabs: [] } }) satisfies AgentReply;

describe(createRouter, () => {
  it("sends each server's reply back under its own id", () => {
    // GIVEN two servers that both ask under id 1
    const sent: AgentRequest[] = [];

    const router = createRouter((request) => {
      sent.push(request);
    });

    const [a, b] = [server(), server()];

    router.request(a, { id: 1, tool: "list_tabs" });
    router.request(b, { id: 1, tool: "list_tabs" });

    // WHEN the extension answers the second request first
    router.reply(tabsReply(sent[1]?.id ?? 0));
    router.reply(tabsReply(sent[0]?.id ?? 0));

    // THEN each server got one reply, under id 1
    expect([a.replies, b.replies]).toStrictEqual([
      [tabsReply(1)],
      [tabsReply(1)],
    ]);
  });

  it("gives the extension distinct ids", () => {
    // GIVEN two servers asking under the same id
    const sent: AgentRequest[] = [];

    const router = createRouter((request) => {
      sent.push(request);
    });

    // WHEN both ask
    router.request(server(), { id: 7, tool: "list_tabs" });
    router.request(server(), { id: 7, tool: "list_tabs" });

    // THEN the extension saw two different ids
    expect(new Set(sent.map(({ id }) => id)).size).toBe(2);
  });

  it("drops replies for a server that left", () => {
    // GIVEN a server that asked, then disconnected
    const sent: AgentRequest[] = [];

    const router = createRouter((request) => {
      sent.push(request);
    });

    const gone = server();

    router.request(gone, { id: 1, tool: "list_tabs" });
    router.drop(gone);

    // WHEN the extension answers
    router.reply(tabsReply(sent[0]?.id ?? 0));

    // THEN nothing was sent to it
    expect(gone.replies).toStrictEqual([]);
  });
});
