import { describe, expect, it } from "@effect/vitest";

import { toBase64 } from "@/src/clipboard/base64";

describe(toBase64, () => {
  it("encodes files larger than one chunk", () => {
    // GIVEN 100,000 bytes, more than one 32 KiB chunk
    const bytes = Uint8Array.from({ length: 100_000 }, (_, i) => i % 256);

    // WHEN encoding them
    const encoded = toBase64(bytes);

    // THEN they decode back to the same bytes
    expect(
      Uint8Array.from(atob(encoded), (char) => char.codePointAt(0) ?? 0)
    ).toStrictEqual(bytes);
  });
});
