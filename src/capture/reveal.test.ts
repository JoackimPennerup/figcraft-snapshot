// @vitest-environment happy-dom
import { describe, expect, it } from "@effect/vitest";

import type { ScrolledWindow } from "@/src/capture/reveal";
import {
  nextScroll,
  scrolledTo,
  settle,
  watchReactions,
} from "@/src/capture/reveal";

describe(nextScroll, () => {
  it("steps most of a viewport at a time and stops at the end", () => {
    // GIVEN a 900px viewport on a page that scrolls to 2000px
    const stops = [0];

    // WHEN stepping until there is no next position
    for (
      let next = nextScroll(0, 900, 2000);
      next !== null;
      next = nextScroll(next, 900, 2000)
    ) {
      stops.push(next);
    }

    // THEN each step is 720px, the last lands on the end, and nothing passes it
    expect(stops).toStrictEqual([0, 720, 1440, 2000]);
  });

  it("has nowhere to go on a page that doesn't scroll", () => {
    // GIVEN a page no taller than the viewport
    const end = 0;

    // WHEN asking for the next position
    const next = nextScroll(0, 900, end);

    // THEN there is none
    expect(next).toBeNull();
  });
});

describe(scrolledTo, () => {
  it("scrolls where asked and returns how to put it back where it was", () => {
    // GIVEN a window the user scrolled to (5, 8)
    const to: string[] = [];

    const win: ScrolledWindow = {
      scrollX: 5,
      scrollY: 8,
      scrollTo: (options?: ScrollToOptions) => {
        to.push(`${options?.left},${options?.top}`);
      },
    };

    // WHEN scrolling it to the top, then putting it back
    const back = scrolledTo(win, 0, 0);
    back();

    // THEN it went there and returned to where the user had it
    expect(to).toStrictEqual(["0,0", "5,8"]);
  });
});

describe(settle, () => {
  it("moves on from a page that stays still", async () => {
    // GIVEN a page that has not reacted to scrolling
    const reactions = watchReactions(document);

    // WHEN waiting after a scroll
    const reacted = await settle(window, reactions, reactions.count(), false);
    reactions.stop();

    // THEN the page is still taken as not reacting
    expect(reacted).toBeFalsy();
  });

  it("notices a page that changes its DOM after a scroll", async () => {
    // GIVEN a page that reveals a section once scrolled
    const reactions = watchReactions(document);
    const before = reactions.count();
    document.body.append(document.createElement("section"));

    // WHEN waiting after the scroll
    const reacted = await settle(window, reactions, before, false);
    reactions.stop();

    // THEN the page is taken as reacting
    expect(reacted).toBeTruthy();
  });

  it("keeps waiting the full step for a page that reacted before", async () => {
    // GIVEN a page that reacted to an earlier scroll, quiet now
    const reactions = watchReactions(document);

    // WHEN waiting after the next scroll
    const reacted = await settle(window, reactions, reactions.count(), true);
    reactions.stop();

    // THEN it is still taken as reacting
    expect(reacted).toBeTruthy();
  });
});
