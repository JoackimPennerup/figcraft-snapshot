const INITIAL: readonly [number, number, number, number, number] = [
  0x67_45_23_01, 0xef_cd_ab_89, 0x98_ba_dc_fe, 0x10_32_54_76, 0xc3_d2_e1_f0,
];

const onArrayBuffer = (bytes: Uint8Array): bytes is Uint8Array<ArrayBuffer> =>
  bytes.buffer instanceof ArrayBuffer;

const nativeSha1 = async (bytes: Uint8Array) =>
  new Uint8Array(
    await crypto.subtle.digest(
      "SHA-1",
      onArrayBuffer(bytes) ? bytes : new Uint8Array(bytes)
    )
  );

const rotate = (value: number, bits: number) =>
  ((value << bits) | (value >>> (32 - bits))) >>> 0;

const pureSha1 = (bytes: Uint8Array) => {
  const blocks = ((bytes.length + 8) >> 6) + 1;
  const padded = new Uint8Array(blocks * 64);
  const view = new DataView(padded.buffer);

  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const bits = bytes.length * 8;

  view.setUint32(padded.length - 8, Math.floor(bits / 2 ** 32), false);
  view.setUint32(padded.length - 4, bits >>> 0, false);

  let [h0, h1, h2, h3, h4] = INITIAL;
  const schedule = new Uint32Array(80);

  for (let at = 0; at < padded.length; at += 64) {
    for (let i = 0; i < 16; i += 1) {
      schedule[i] = view.getUint32(at + i * 4, false);
    }

    for (let i = 16; i < 80; i += 1) {
      schedule[i] = rotate(
        (schedule[i - 3] ?? 0) ^
          (schedule[i - 8] ?? 0) ^
          (schedule[i - 14] ?? 0) ^
          (schedule[i - 16] ?? 0),
        1
      );
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;

    for (let t = 0; t < 80; t += 1) {
      let f = b ^ c ^ d;
      let k = 0xca_62_c1_d6;

      if (t < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a_82_79_99;
      } else if (t < 40) {
        k = 0x6e_d9_eb_a1;
      } else if (t < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f_1b_bc_dc;
      }

      const next =
        (rotate(a, 5) + (f >>> 0) + e + k + (schedule[t] ?? 0)) >>> 0;

      e = d;
      d = c;
      c = rotate(b, 30);
      b = a;
      a = next;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
  }

  const digest = new Uint8Array(20);
  const out = new DataView(digest.buffer);

  out.setUint32(0, h0, false);
  out.setUint32(4, h1, false);
  out.setUint32(8, h2, false);
  out.setUint32(12, h3, false);
  out.setUint32(16, h4, false);

  return digest;
};

/**
 * The SHA-1 digest of `bytes`, which `.fig` files name their images by: the browser's own, which
 * pages served over plain HTTP don't have, else one computed here (the message padded with a 1
 * bit, then zeros, then its length in bits as a big-endian 64-bit number). An image of several
 * megabytes takes milliseconds either way, where hashing it a byte at a time took most of a copy.
 *
 * @param bytes - the bytes to hash
 * @returns the 20-byte digest
 */
export const sha1 = async (bytes: Uint8Array) =>
  crypto.subtle === undefined ? pureSha1(bytes) : await nativeSha1(bytes);
