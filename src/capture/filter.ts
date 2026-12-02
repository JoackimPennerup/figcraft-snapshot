import type { Effect } from "@/src/capture/model";
import { shadowEffects } from "@/src/capture/shadow";

const FUNCTION = /(?<name>[a-z-]+)\((?<args>(?:[^()]|\([^()]*\))*)\)/giu;

const functionsOf = (filter: string) =>
  filter === "" || filter === "none"
    ? []
    : [...filter.matchAll(FUNCTION)].map((match) => ({
        name: match.groups?.name?.toLowerCase() ?? "",
        args: match.groups?.args ?? "",
      }));

const blurRadius = (args: string) => 2 * (Number.parseFloat(args) || 0);

/**
 * The effects a computed `filter` and `backdrop-filter` make: `blur()` as a layer or background
 * blur, `drop-shadow()` as a drop shadow. The other filter functions (colour changes, SVG filters)
 * have no effect to become.
 *
 * @param filter - The computed `filter`.
 * @param backdropFilter - The computed `backdrop-filter` (`-webkit-backdrop-filter` on Safari).
 * @returns The effects, and whether a function was left out.
 */
export const filterEffects = (filter: string, backdropFilter: string) => {
  const effects: Effect[] = [];
  let leftOut = false;

  for (const { name, args } of functionsOf(filter)) {
    if (name === "blur") {
      const radius = blurRadius(args);

      if (radius > 0) {
        effects.push({ type: "FOREGROUND_BLUR", radius });
      }
    } else if (name === "drop-shadow") {
      effects.push(...shadowEffects(args, false));
    } else {
      leftOut = true;
    }
  }

  for (const { name, args } of functionsOf(backdropFilter)) {
    if (name === "blur") {
      const radius = blurRadius(args);

      if (radius > 0) {
        effects.push({ type: "BACKGROUND_BLUR", radius });
      }
    } else {
      leftOut = true;
    }
  }

  return { effects, leftOut };
};
