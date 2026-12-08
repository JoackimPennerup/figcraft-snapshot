import type { AgentReply, AgentRequest } from "@/src/agent/protocol";

/** Somewhere a reply can be sent: an MCP server's connection to the host. */
export interface ReplyTarget {
  readonly send: (reply: AgentReply) => void;
}

/**
 * Routes calls from several MCP servers through the one connection to the extension. Each call
 * goes on under an id of the host's own, since two servers may pick the same; its reply comes
 * back to the server that asked, under that server's id.
 *
 * @param toExtension - Sends a request to the extension.
 * @returns What to do with a server's request, the extension's reply, and a server leaving.
 */
export const createRouter = (toExtension: (request: AgentRequest) => void) => {
  const pending = new Map<
    number,
    { readonly target: ReplyTarget; readonly id: number }
  >();

  let next = 1;

  return {
    request: (target: ReplyTarget, request: AgentRequest) => {
      const id = next;
      next += 1;
      pending.set(id, { target, id: request.id });
      toExtension({ ...request, id });
    },
    reply: (reply: AgentReply) => {
      const route = pending.get(reply.id);

      if (route === undefined) {
        return;
      }

      pending.delete(reply.id);
      route.target.send({ ...reply, id: route.id });
    },
    drop: (target: ReplyTarget) => {
      for (const [id, route] of pending) {
        if (route.target === target) {
          pending.delete(id);
        }
      }
    },
  };
};
