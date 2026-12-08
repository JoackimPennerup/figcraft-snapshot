const UNSAFE = /[^\p{L}\p{N}]+/gu;

/**
 * A `.fig` file's name for a capture: its layer's name in letters, digits and dashes, then when
 * it was made, so captures never overwrite each other.
 *
 * @param name - The capture's name (the page's title, or the element's id or tag).
 * @param now - When it was made.
 * @returns The file name, `.fig` included.
 */
export const figFileName = (name: string, now: Date) => {
  const slug =
    name.toLowerCase().replaceAll(UNSAFE, "-").replaceAll(/^-|-$/gu, "") ||
    "snapshot";

  const stamp = now.toISOString().replaceAll(/[:.]/gu, "-").replace(/Z$/u, "");

  return `${slug.slice(0, 60)}-${stamp}.fig`;
};

/**
 * Bytes as a short size for people, like `1.2 MB`.
 *
 * @param bytes - How many bytes.
 * @returns The size in kB below a megabyte, else MB, to one decimal.
 */
export const sizeOf = (bytes: number) =>
  bytes < 1_000_000
    ? `${(bytes / 1000).toFixed(1)} kB`
    : `${(bytes / 1_000_000).toFixed(1)} MB`;
