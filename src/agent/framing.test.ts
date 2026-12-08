import { describe, expect, it } from "@effect/vitest";

import {
  encodeLine,
  encodeNative,
  lineDecoder,
  nativeDecoder,
} from "@/src/agent/framing";
import type { AgentReply } from "@/src/agent/protocol";

const tabs = (id: number) =>
  ({ id, ok: true, result: { tabs: [] } }) satisfies AgentReply;

describe(nativeDecoder, () => {
  it("reads a frame split across chunks", () => {
    // GIVEN a frame cut into single bytes
    const frame = encodeNative({ id: 1, tool: "list_tabs" });
    const decode = nativeDecoder();

    // WHEN feeding it a byte at a time
    const messages = [...frame].flatMap((byte) => decode(Uint8Array.of(byte)));

    // THEN the message comes out once, whole
    expect(messages).toStrictEqual([{ id: 1, tool: "list_tabs" }]);
  });

  it("reads several frames from one chunk", () => {
    // GIVEN two frames in one chunk
    const one = encodeNative(tabs(1));
    const two = encodeNative(tabs(2));
    const chunk = new Uint8Array(one.length + two.length);
    chunk.set(one);
    chunk.set(two, one.length);

    // WHEN decoding it
    const messages = nativeDecoder()(chunk);

    // THEN both come out, in order
    expect(messages).toStrictEqual([tabs(1), tabs(2)]);
  });

  it("skips a frame that isn't JSON and reads the next", () => {
    // GIVEN a frame of garbage, then a good one
    const garbage = Uint8Array.of(3, 0, 0, 0, 120, 121, 122);
    const good = encodeNative(tabs(3));
    const decode = nativeDecoder();

    // WHEN decoding both
    const messages = [...decode(garbage), ...decode(good)];

    // THEN only the good one comes out
    expect(messages).toStrictEqual([tabs(3)]);
  });

  it("writes the length little-endian before the body", () => {
    // GIVEN a request
    const message = { id: 1, tool: "list_tabs" } as const;

    // WHEN encoding it
    const frame = encodeNative(message);

    // THEN the header holds its JSON's length, which follows
    const json = JSON.stringify(message);
    expect([...frame]).toStrictEqual([
      json.length,
      0,
      0,
      0,
      ...new TextEncoder().encode(json),
    ]);
  });
});

describe(lineDecoder, () => {
  it("reads lines split and joined across chunks", () => {
    // GIVEN two lines cut in awkward places
    const text = `${encodeLine(tabs(1))}${encodeLine(tabs(2))}`;
    const decode = lineDecoder();

    // WHEN feeding three pieces
    const messages = [
      ...decode(text.slice(0, 4)),
      ...decode(text.slice(4, 12)),
      ...decode(text.slice(12)),
    ];

    // THEN both lines come out, in order
    expect(messages).toStrictEqual([tabs(1), tabs(2)]);
  });

  it("skips a line that isn't JSON", () => {
    // GIVEN a bad line then a good one
    const decode = lineDecoder();

    // WHEN decoding them
    const messages = decode(`nope\n${encodeLine(tabs(4))}`);

    // THEN only the good one comes out
    expect(messages).toStrictEqual([tabs(4)]);
  });
});
