import type { AgentMessage } from "@/src/agent/protocol";

const HEADER = 4;

const parse = (text: string) => {
  try {
    const value: unknown = JSON.parse(text);

    return { value };
  } catch {
    return null;
  }
};

/**
 * A message as native messaging frames it: its JSON in UTF-8 after its length, a 32-bit integer in
 * the machine's byte order (little-endian on every platform browsers run on).
 *
 * @param message - A request or a reply.
 * @returns The frame's bytes.
 */
export const encodeNative = (message: AgentMessage) => {
  const body = new TextEncoder().encode(JSON.stringify(message));
  const frame = new Uint8Array(HEADER + body.length);
  new DataView(frame.buffer).setUint32(0, body.length, true);
  frame.set(body, HEADER);

  return frame;
};

/**
 * Reads native messaging frames from a stream's chunks, which may split or join them. A frame's
 * body goes into a buffer of its size as its chunks come, so a large one is copied once. Frames
 * that aren't JSON are skipped.
 *
 * @returns A function taking the next chunk and giving the messages it completed.
 */
export const nativeDecoder = () => {
  const header = new Uint8Array(HEADER);
  let headerFill = 0;
  let body: Uint8Array | undefined;
  let bodyFill = 0;
  const utf8 = new TextDecoder();

  return (chunk: Uint8Array) => {
    const messages: unknown[] = [];
    let at = 0;

    while (at < chunk.length) {
      if (body === undefined) {
        const take = Math.min(HEADER - headerFill, chunk.length - at);
        header.set(chunk.subarray(at, at + take), headerFill);
        headerFill += take;
        at += take;

        if (headerFill === HEADER) {
          body = new Uint8Array(new DataView(header.buffer).getUint32(0, true));
          bodyFill = 0;
          headerFill = 0;
        }
      }

      if (body !== undefined) {
        const take = Math.min(body.length - bodyFill, chunk.length - at);
        body.set(chunk.subarray(at, at + take), bodyFill);
        bodyFill += take;
        at += take;

        if (bodyFill === body.length) {
          const parsed = parse(utf8.decode(body));
          body = undefined;

          if (parsed !== null) {
            messages.push(parsed.value);
          }
        }
      }
    }

    return messages;
  };
};

/**
 * A message as one line of JSON, how the host and the MCP server talk over their socket.
 *
 * @param message - A request or a reply.
 * @returns The line, newline included.
 */
export const encodeLine = (message: AgentMessage) =>
  `${JSON.stringify(message)}\n`;

/**
 * Reads lines of JSON from a stream's text chunks, which may split or join them. A line's pieces
 * are joined once it ends, so a long one isn't scanned again with each chunk. Lines that aren't
 * JSON are skipped.
 *
 * @returns A function taking the next chunk and giving the messages it completed.
 */
export const lineDecoder = () => {
  let pending: string[] = [];

  return (chunk: string) => {
    const messages: unknown[] = [];
    let start = 0;
    let end = chunk.indexOf("\n");

    while (end !== -1) {
      pending.push(chunk.slice(start, end));
      const parsed = parse(pending.join(""));
      pending = [];

      if (parsed !== null) {
        messages.push(parsed.value);
      }

      start = end + 1;
      end = chunk.indexOf("\n", start);
    }

    if (start < chunk.length) {
      pending.push(chunk.slice(start));
    }

    return messages;
  };
};
