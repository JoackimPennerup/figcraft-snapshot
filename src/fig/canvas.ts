import { debugStep, debugWarn } from "@/src/debug/debug";
import { describeError, formatBytes } from "@/src/debug/log";

const MAGIC = "fig-kiwi";
const VERSION = 101;

const STORED_BLOCK = 0xff_ff;

/**
 * `bytes` as raw deflate in stored blocks: valid deflate any inflater reads, but not compressed.
 *
 * @param bytes - the bytes to store
 * @returns the deflate stream
 */
export const storeRaw = (bytes: Uint8Array) => {
  const blocks = Math.max(1, Math.ceil(bytes.length / STORED_BLOCK));
  const out = new Uint8Array(bytes.length + blocks * 5);
  const view = new DataView(out.buffer);
  let at = 0;

  for (let block = 0; block < blocks; block += 1) {
    const from = block * STORED_BLOCK;
    const piece = bytes.subarray(from, from + STORED_BLOCK);
    out[at] = block === blocks - 1 ? 1 : 0;
    view.setUint16(at + 1, piece.length, true);
    view.setUint16(at + 3, ~piece.length & STORED_BLOCK, true);
    out.set(piece, at + 5);
    at += 5 + piece.length;
  }

  return out;
};

const compressRaw = async (bytes: Uint8Array) => {
  const stream = new CompressionStream("deflate-raw");
  const writer = stream.writable.getWriter();

  const [deflated] = await Promise.all([
    new Response(stream.readable).arrayBuffer(),
    writer.write(new Uint8Array(bytes)),
    writer.close(),
  ]);

  return new Uint8Array(deflated);
};

/**
 * `bytes` as raw deflate (no zlib header), as `.fig` chunks are: compressed by the browser, or in
 * stored blocks where its `CompressionStream` refuses them (Safari's, in an extension's content
 * script, takes no chunk as an `ArrayBuffer`).
 *
 * @param bytes - the bytes to compress
 * @returns the deflated bytes
 */
export const deflateRaw = async (bytes: Uint8Array) => {
  try {
    const deflated = await compressRaw(bytes);
    debugStep(
      "deflated",
      `${formatBytes(bytes.length)} → ${formatBytes(deflated.length)}`
    );

    return deflated;
  } catch (error) {
    debugWarn(
      "CompressionStream refused: stored uncompressed",
      describeError(error)
    );

    return storeRaw(bytes);
  }
};

/**
 * `canvas.fig`: the `fig-kiwi` magic and a little-endian u32 version, then the binary schema and
 * the message, each raw-deflated behind its little-endian u32 length.
 *
 * @param schema - the binary schema
 * @param message - the encoded message
 * @returns the `canvas.fig` bytes
 */
export const encodeCanvas = async (schema: Uint8Array, message: Uint8Array) => {
  const [deflatedSchema, deflatedMessage] = await Promise.all([
    deflateRaw(schema),
    deflateRaw(message),
  ]);

  const canvas = new Uint8Array(
    12 + 4 + deflatedSchema.length + 4 + deflatedMessage.length
  );

  const view = new DataView(canvas.buffer);
  canvas.set(new TextEncoder().encode(MAGIC), 0);
  view.setUint32(8, VERSION, true);
  let at = 12;

  for (const chunk of [deflatedSchema, deflatedMessage]) {
    view.setUint32(at, chunk.length, true);
    canvas.set(chunk, at + 4);
    at += 4 + chunk.length;
  }

  return canvas;
};
